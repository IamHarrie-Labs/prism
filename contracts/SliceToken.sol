// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";

/// @notice One side of a Prism series. A plain ERC-20 with exact transfers, so it can go inside a composite.
contract SliceToken is ERC20Permit {
    address public immutable prism;
    uint256 public immutable seriesId;
    uint8 private immutable _decimals;

    error NotPrism();

    constructor(string memory name_, string memory symbol_, uint8 decimals_, uint256 id)
        ERC20(name_, symbol_)
        ERC20Permit(name_)
    {
        prism = msg.sender;
        seriesId = id;
        _decimals = decimals_;
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    function mint(address to, uint256 amount) external {
        if (msg.sender != prism) revert NotPrism();
        _mint(to, amount);
    }

    function burn(address from, uint256 amount) external {
        if (msg.sender != prism) revert NotPrism();
        _burn(from, amount);
    }
}
