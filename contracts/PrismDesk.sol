// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {Prism} from "./Prism.sol";

/// @title PrismDesk
/// @notice A board of escrowed offers for slices, and borrowing in one transaction. A lender offers cash for SAFER;
/// a borrower splits a basket straight into that offer, takes the cash and keeps RISE, the right to buy the basket back.
/// No owner and no fee. The desk never holds anything but open offers.
contract PrismDesk is ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Offer {
        address maker;
        address sell;
        address buy;
        uint256 left; // of sell, still in escrow
        uint256 sellAmount; // the price, as posted: sellAmount for buyAmount
        uint256 buyAmount;
    }

    Prism public immutable prism;
    Offer[] private _offers;

    event Offered(uint256 indexed offerId, address indexed maker, address indexed sell, address buy, uint256 sellAmount, uint256 buyAmount);
    event Filled(uint256 indexed offerId, address indexed taker, uint256 sold, uint256 bought);
    event Cancelled(uint256 indexed offerId, uint256 returned);
    event Borrowed(uint256 indexed seriesId, uint256 indexed offerId, address indexed borrower, uint256 safer, uint256 received);

    error BadOffer();
    error NotMaker();
    error TooMuch(uint256 needed, uint256 max);
    error TooLittle(uint256 got, uint256 min);
    error InexactTransfer(address token);

    constructor(Prism prism_) {
        prism = prism_;
    }

    function count() external view returns (uint256) {
        return _offers.length;
    }

    function offer(uint256 offerId) external view returns (Offer memory) {
        return _offers[offerId];
    }

    /// @notice What a taker pays for `sold`, rounded up for the maker.
    function costOf(uint256 offerId, uint256 sold) public view returns (uint256) {
        Offer storage o = _offers[offerId];
        return Math.mulDiv(sold, o.buyAmount, o.sellAmount, Math.Rounding.Ceil);
    }

    function post(address sell, address buy, uint256 sellAmount, uint256 buyAmount) external nonReentrant returns (uint256 offerId) {
        if (sell == buy || sellAmount == 0 || buyAmount == 0 || buy.code.length == 0) revert BadOffer();
        offerId = _offers.length;
        _offers.push(Offer(msg.sender, sell, buy, sellAmount, sellAmount, buyAmount));
        _pull(sell, sellAmount);
        emit Offered(offerId, msg.sender, sell, buy, sellAmount, buyAmount);
    }

    function cancel(uint256 offerId) external nonReentrant {
        Offer storage o = _offers[offerId];
        if (o.maker != msg.sender) revert NotMaker();
        uint256 left = o.left;
        o.left = 0;
        if (left != 0) IERC20(o.sell).safeTransfer(msg.sender, left);
        emit Cancelled(offerId, left);
    }

    function fill(uint256 offerId, uint256 sold, uint256 maxPay, address to) external nonReentrant returns (uint256 paid) {
        Offer storage o = _offers[offerId];
        if (sold == 0) revert BadOffer();
        if (sold > o.left) revert TooMuch(sold, o.left);
        paid = costOf(offerId, sold);
        if (paid > maxPay) revert TooMuch(paid, maxPay);
        o.left -= sold;
        IERC20(o.buy).safeTransferFrom(msg.sender, o.maker, paid);
        IERC20(o.sell).safeTransfer(to, sold);
        emit Filled(offerId, msg.sender, sold, paid);
    }

    /// @notice Split `safer` out of the caller's basket, sell SAFER into a standing offer, and keep RISE.
    /// The caller approves this desk for the asset, and for cash where the series already holds some.
    function borrow(uint256 seriesId, uint256 offerId, uint256 safer, uint256 maxAsset, uint256 maxCash, uint256 minReceived)
        external
        nonReentrant
        returns (uint256 received)
    {
        Prism.Series memory s = prism.series(seriesId);
        Offer storage o = _offers[offerId];
        if (o.buy != address(s.safer)) revert BadOffer();
        received = Math.mulDiv(safer, o.sellAmount, o.buyAmount);
        if (received == 0 || received < minReceived) revert TooLittle(received, minReceived);
        if (received > o.left) revert TooMuch(received, o.left);
        (uint256 assetIn, uint256 cashIn,) = prism.previewSplit(seriesId, safer);
        if (assetIn > maxAsset) revert TooMuch(assetIn, maxAsset);
        if (cashIn > maxCash) revert TooMuch(cashIn, maxCash);
        o.left -= received;

        _pull(s.asset, assetIn);
        IERC20(s.asset).forceApprove(address(prism), assetIn);
        if (cashIn != 0) {
            _pull(s.cash, cashIn);
            IERC20(s.cash).forceApprove(address(prism), cashIn);
        }
        prism.split(seriesId, safer, assetIn, cashIn, o.maker, msg.sender);
        IERC20(o.sell).safeTransfer(msg.sender, received);
        emit Filled(offerId, msg.sender, received, safer);
        emit Borrowed(seriesId, offerId, msg.sender, safer, received);
    }

    function _pull(address token, uint256 amount) private {
        uint256 before = IERC20(token).balanceOf(address(this));
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        if (IERC20(token).balanceOf(address(this)) - before != amount) revert InexactTransfer(token);
    }
}
