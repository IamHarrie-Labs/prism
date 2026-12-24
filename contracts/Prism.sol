// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {SliceToken} from "./SliceToken.sol";

/// @title Prism
/// @notice Splits a token into two slices by risk. RISE may buy the token for a fixed strike until expiry.
/// SAFER holds everything else: the strike where it was paid, the token where it was not. What is left at expiry is
/// sold in a falling-price auction that never goes below the strike: SAFER keeps the strike, RISE gets the surplus.
/// No price is read, nothing is liquidated, and there is no owner, fee, pause or upgrade.
///
/// Before expiry, for every series: tokens locked == RISE in existence.
/// Rebasing tokens are not supported: a series that uses one can lose its own backing, never another series'.
contract Prism is ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Series {
        address asset; // what is split
        address cash; // what the strike is paid in: any other token, a basket included
        uint40 expiry;
        uint8 halvings; // the auction opens at strike * 2^halvings
        uint256 strike; // cash base units for one whole asset
        uint256 unit; // base units in one whole asset
        SliceToken safer;
        SliceToken rise;
        uint256 locked; // asset held for this series
        uint256 paid; // cash belonging to SAFER
        uint256 surplus; // cash belonging to RISE, from the auction
    }

    enum Phase {
        Open,
        Auction,
        Settled
    }

    uint256 public constant AUCTION = 24 hours;
    uint256 public constant MAX_TERM = 730 days;

    Series[] private _series;

    event SeriesCreated(uint256 indexed id, address indexed asset, address indexed cash, uint256 strike, uint40 expiry, uint8 halvings, address safer, address rise);
    event Split(uint256 indexed id, address indexed by, uint256 saferOut, uint256 riseOut, uint256 assetIn, uint256 cashIn);
    event Merged(uint256 indexed id, address indexed by, uint256 saferIn, uint256 riseIn, uint256 assetOut, uint256 cashOut);
    event Exercised(uint256 indexed id, address indexed by, uint256 amount, uint256 cashIn);
    event AuctionBuy(uint256 indexed id, address indexed by, uint256 amount, uint256 cashIn, uint256 surplus);
    event SaferRedeemed(uint256 indexed id, address indexed by, uint256 amount, uint256 assetOut, uint256 cashOut);
    event RiseRedeemed(uint256 indexed id, address indexed by, uint256 amount, uint256 cashOut);

    error BadSeries();
    error WrongPhase(Phase phase);
    error ZeroAmount();
    error SeriesFull();
    error TooMuch(uint256 needed, uint256 max);
    error InexactTransfer(address token);

    // ------------------------------------------------------------------ views

    function count() external view returns (uint256) {
        return _series.length;
    }

    function series(uint256 id) external view returns (Series memory) {
        return _series[id];
    }

    /// @notice Settled early if the auction sells everything.
    function phase(uint256 id) public view returns (Phase) {
        Series storage s = _series[id];
        if (block.timestamp < s.expiry) return Phase.Open;
        if (s.locked != 0 && block.timestamp < s.expiry + AUCTION) return Phase.Auction;
        return Phase.Settled;
    }

    /// @notice Cash for `amount` of asset at the strike, rounded up.
    function strikeCost(uint256 id, uint256 amount) public view returns (uint256) {
        Series storage s = _series[id];
        return Math.mulDiv(amount, s.strike, s.unit, Math.Rounding.Ceil);
    }

    /// @notice The auction price for `amount` now. Halves at even steps, straight lines between, and ends at the strike.
    function auctionCost(uint256 id, uint256 amount) public view returns (uint256) {
        Series storage s = _series[id];
        uint256 n = s.halvings;
        uint256 t = block.timestamp <= s.expiry ? 0 : block.timestamp - s.expiry;
        if (t >= AUCTION) return strikeCost(id, amount);
        uint256 scaled = t * n;
        uint256 step = scaled / AUCTION;
        uint256 high = s.strike << (n - step);
        // high falls to high / 2 over this step
        uint256 price = high - Math.mulDiv(high / 2, scaled % AUCTION, AUCTION);
        return Math.mulDiv(amount, price, s.unit, Math.Rounding.Ceil);
    }

    /// @notice What a split needs. One for one in a fresh series. After an early exercise SAFER is part cash, so a
    /// newcomer brings the same mix: nobody can buy into cash that others have already been paid.
    function previewSplit(uint256 id, uint256 saferOut) public view returns (uint256 assetIn, uint256 cashIn, uint256 riseOut) {
        Series storage s = _series[id];
        uint256 supply = s.safer.totalSupply();
        if (supply == 0) return (saferOut, 0, saferOut);
        if (s.locked == 0) revert SeriesFull();
        assetIn = Math.mulDiv(saferOut, s.locked, supply, Math.Rounding.Ceil);
        cashIn = Math.mulDiv(saferOut, s.paid, supply, Math.Rounding.Ceil);
        riseOut = assetIn;
    }

    /// @notice What `saferIn` rejoins into, and the RISE it takes.
    function previewMerge(uint256 id, uint256 saferIn) public view returns (uint256 riseIn, uint256 assetOut, uint256 cashOut) {
        Series storage s = _series[id];
        uint256 supply = s.safer.totalSupply();
        if (supply == 0) return (0, 0, 0);
        riseIn = Math.mulDiv(saferIn, s.locked, supply);
        assetOut = riseIn;
        cashOut = Math.mulDiv(saferIn, s.paid, supply);
    }

    function previewRedeemSafer(uint256 id, uint256 amount) public view returns (uint256 assetOut, uint256 cashOut) {
        Series storage s = _series[id];
        uint256 supply = s.safer.totalSupply();
        if (supply == 0) return (0, 0);
        assetOut = Math.mulDiv(amount, s.locked, supply);
        cashOut = Math.mulDiv(amount, s.paid, supply);
    }

    function previewRedeemRise(uint256 id, uint256 amount) public view returns (uint256 cashOut) {
        Series storage s = _series[id];
        uint256 supply = s.rise.totalSupply();
        return supply == 0 ? 0 : Math.mulDiv(amount, s.surplus, supply);
    }

    // ------------------------------------------------------------------ open

    /// @notice Anyone can open a series. Terms may repeat: if they could not, a stranger could spoil a set of terms for good
    /// by opening it with dust and exercising it.
    function create(address asset, address cash, uint256 strike, uint40 expiry, uint8 halvings) external returns (uint256 id) {
        if (
            asset == cash || asset.code.length == 0 || cash.code.length == 0 || strike == 0 || strike > type(uint128).max
                || halvings == 0 || halvings > 7 || expiry <= block.timestamp || expiry > block.timestamp + MAX_TERM
        ) revert BadSeries();
        uint8 dec = IERC20Metadata(asset).decimals();
        if (dec > 36) revert BadSeries();

        id = _series.length;
        string memory n = Strings.toString(id);
        SliceToken safer = new SliceToken(string.concat("Prism Safer #", n), string.concat("SAFER-", n), dec, id);
        SliceToken rise = new SliceToken(string.concat("Prism Rise #", n), string.concat("RISE-", n), dec, id);
        _series.push(Series(asset, cash, expiry, halvings, strike, 10 ** dec, safer, rise, 0, 0, 0));
        emit SeriesCreated(id, asset, cash, strike, expiry, halvings, address(safer), address(rise));
    }

    /// @notice Lock the asset, receive both slices. The two can go to different people.
    function split(uint256 id, uint256 saferOut, uint256 maxAsset, uint256 maxCash, address saferTo, address riseTo)
        external
        nonReentrant
        returns (uint256 assetIn, uint256 cashIn, uint256 riseOut)
    {
        _only(id, Phase.Open);
        if (saferOut == 0) revert ZeroAmount();
        Series storage s = _series[id];
        (assetIn, cashIn, riseOut) = previewSplit(id, saferOut);
        if (assetIn > maxAsset) revert TooMuch(assetIn, maxAsset);
        if (cashIn > maxCash) revert TooMuch(cashIn, maxCash);
        s.locked += assetIn;
        s.paid += cashIn;
        s.safer.mint(saferTo, saferOut);
        s.rise.mint(riseTo, riseOut);
        _pull(s.asset, assetIn);
        _pull(s.cash, cashIn);
        emit Split(id, msg.sender, saferOut, riseOut, assetIn, cashIn);
    }

    /// @notice Hand back matching slices before expiry and take out what they hold.
    function merge(uint256 id, uint256 saferIn, address to)
        external
        nonReentrant
        returns (uint256 riseIn, uint256 assetOut, uint256 cashOut)
    {
        _only(id, Phase.Open);
        if (saferIn == 0) revert ZeroAmount();
        Series storage s = _series[id];
        (riseIn, assetOut, cashOut) = previewMerge(id, saferIn);
        s.locked -= assetOut;
        s.paid -= cashOut;
        s.safer.burn(msg.sender, saferIn);
        s.rise.burn(msg.sender, riseIn);
        _push(s.asset, to, assetOut);
        _push(s.cash, to, cashOut);
        emit Merged(id, msg.sender, saferIn, riseIn, assetOut, cashOut);
    }

    /// @notice RISE pays the strike and takes the asset, any time before expiry.
    function exercise(uint256 id, uint256 amount, address to) external nonReentrant returns (uint256 cashIn) {
        _only(id, Phase.Open);
        if (amount == 0) revert ZeroAmount();
        Series storage s = _series[id];
        cashIn = strikeCost(id, amount);
        s.locked -= amount;
        s.paid += cashIn;
        s.rise.burn(msg.sender, amount);
        _pull(s.cash, cashIn);
        _push(s.asset, to, amount);
        emit Exercised(id, msg.sender, amount, cashIn);
    }

    // --------------------------------------------------------------- auction

    /// @notice Buy from the closing auction. Part of the lot is fine.
    function buy(uint256 id, uint256 amount, uint256 maxCash, address to) external nonReentrant returns (uint256 cashIn) {
        _only(id, Phase.Auction);
        if (amount == 0) revert ZeroAmount();
        Series storage s = _series[id];
        cashIn = auctionCost(id, amount);
        if (cashIn > maxCash) revert TooMuch(cashIn, maxCash);
        uint256 base = strikeCost(id, amount);
        s.locked -= amount;
        s.paid += base;
        s.surplus += cashIn - base;
        _pull(s.cash, cashIn);
        _push(s.asset, to, amount);
        emit AuctionBuy(id, msg.sender, amount, cashIn, cashIn - base);
    }

    // --------------------------------------------------------------- settled

    /// @notice SAFER's part of the strike collected, and of any asset nobody bought.
    function redeemSafer(uint256 id, uint256 amount, address to) external nonReentrant returns (uint256 assetOut, uint256 cashOut) {
        _only(id, Phase.Settled);
        if (amount == 0) revert ZeroAmount();
        Series storage s = _series[id];
        (assetOut, cashOut) = previewRedeemSafer(id, amount);
        s.locked -= assetOut;
        s.paid -= cashOut;
        s.safer.burn(msg.sender, amount);
        _push(s.asset, to, assetOut);
        _push(s.cash, to, cashOut);
        emit SaferRedeemed(id, msg.sender, amount, assetOut, cashOut);
    }

    /// @notice RISE's part of what the auction made above the strike.
    function redeemRise(uint256 id, uint256 amount, address to) external nonReentrant returns (uint256 cashOut) {
        _only(id, Phase.Settled);
        if (amount == 0) revert ZeroAmount();
        Series storage s = _series[id];
        cashOut = previewRedeemRise(id, amount);
        s.surplus -= cashOut;
        s.rise.burn(msg.sender, amount);
        _push(s.cash, to, cashOut);
        emit RiseRedeemed(id, msg.sender, amount, cashOut);
    }

    // -------------------------------------------------------------- internal

    function _only(uint256 id, Phase wanted) private view {
        Phase now_ = phase(id);
        if (now_ != wanted) revert WrongPhase(now_);
    }

    function _pull(address token, uint256 amount) private {
        if (amount == 0) return;
        uint256 before = IERC20(token).balanceOf(address(this));
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        if (IERC20(token).balanceOf(address(this)) - before != amount) revert InexactTransfer(token);
    }

    function _push(address token, address to, uint256 amount) private {
        if (amount != 0) IERC20(token).safeTransfer(to, amount);
    }
}
