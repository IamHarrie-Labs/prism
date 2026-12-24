// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// Test only. Never deployed by the app.
contract TestToken is ERC20 {
    uint8 private immutable _d;

    constructor(string memory s, uint8 d) ERC20(s, s) {
        _d = d;
    }

    function decimals() public view override returns (uint8) {
        return _d;
    }

    function mint(address to, uint256 a) external {
        _mint(to, a);
    }
}

/// Takes 1% on each transfer.
contract TaxToken is TestToken {
    constructor() TestToken("TAX", 18) {}

    function _update(address from, address to, uint256 v) internal override {
        if (from != address(0) && to != address(0)) {
            super._update(from, address(0xdead), v / 100);
            v -= v / 100;
        }
        super._update(from, to, v);
    }
}

/// Calls back into a target while it is being transferred.
contract EvilToken is TestToken {
    address public target;
    bytes public data;
    bool public entered;
    bytes4 public blockedWith;

    constructor() TestToken("EVIL", 18) {}

    function arm(address t, bytes calldata d) external {
        target = t;
        data = d;
    }

    function _update(address from, address to, uint256 v) internal override {
        super._update(from, to, v);
        if (target != address(0) && from != address(0)) {
            address t = target;
            target = address(0);
            (bool ok, bytes memory r) = t.call(data);
            entered = ok;
            if (!ok && r.length >= 4) blockedWith = bytes4(r);
        }
    }
}
