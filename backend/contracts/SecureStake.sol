// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title SecureStake — Confidential staking with FHEVM
/// @notice Demonstrates encrypted staking amounts and reward accrual fully computed in FHE.
/// @dev This contract follows the same FHE usage patterns as the Zama template (fromExternal, allow/allowThis, externalEuintX inputs, returning encrypted handles).
contract SecureStake is ZamaEthereumConfig {
    // ---------------------------------------------------------------------
    // Parameters
    // ---------------------------------------------------------------------
    uint64 public constant BASIS_POINTS_DENOMINATOR = 10_000; // 100% = 10000 bps
    uint64 public constant YEAR_IN_SECONDS = 365 days;

    // APR in basis points (e.g. 500 = 5.00%)
    uint64 public aprBasisPoints = 500;

    // ---------------------------------------------------------------------
    // Encrypted State
    // ---------------------------------------------------------------------
    euint64 private _totalStake;              // Encrypted total stake
    euint64 private _totalAccruedRewards;     // Encrypted global accrued rewards

    mapping(address => euint64) private _userStake;   // Encrypted user stake
    mapping(address => euint64) private _userAccrued; // Encrypted user accrued rewards (persistent)

    // ---------------------------------------------------------------------
    // Clear State
    // ---------------------------------------------------------------------
    mapping(address => uint256) private _lastUpdate; // last accrual update per user
    uint256 private _globalLastUpdate;               // last global accrual update

    // ---------------------------------------------------------------------
    // Views - Encrypted getters
    // ---------------------------------------------------------------------
    function getTotalStake() external view returns (euint64) {
        return _totalStake;
    }

    function getTotalAccruedRewards() external view returns (euint64) {
        return _totalAccruedRewards;
    }

    function getMyStake() external view returns (euint64) {
        return _userStake[msg.sender];
    }

    function getUserStake(address user) external view returns (euint64) {
        return _userStake[user];
    }

    function getMyAccruedStored() external view returns (euint64) {
        return _userAccrued[msg.sender];
    }

    // ---------------------------------------------------------------------
    // Mutations - stake/unstake (encrypted inputs)
    // ---------------------------------------------------------------------
    /// @notice Stake an encrypted amount.
    /// @param inputEuint64 encrypted stake amount
    /// @param inputProof input proof from Relayer SDK
    function stake(externalEuint64 inputEuint64, bytes calldata inputProof) external {
        // 1) Accrue user rewards up to now, then update state
        _refreshGlobalAccrued();
        _refreshUserAccrued(msg.sender);

        // 2) Convert external input to internal encrypted type
        euint64 encAmount = FHE.fromExternal(inputEuint64, inputProof);

        // 3) Update user and totals
        _userStake[msg.sender] = FHE.add(_userStake[msg.sender], encAmount);
        _totalStake = FHE.add(_totalStake, encAmount);

        // 4) Grant ACLs (same pattern as template)
        FHE.allowThis(_userStake[msg.sender]);
        FHE.allow(_userStake[msg.sender], msg.sender);
        FHE.allowThis(_totalStake);
        FHE.allow(_totalStake, msg.sender);
    }

    /// @notice Unstake an encrypted amount.
    /// @param inputEuint64 encrypted unstake amount
    /// @param inputProof input proof from Relayer SDK
    /// @dev Overflow/underflow checks are omitted (same as template example). In production, implement range checks.
    function unstake(externalEuint64 inputEuint64, bytes calldata inputProof) external {
        _refreshGlobalAccrued();
        _refreshUserAccrued(msg.sender);

        euint64 encAmount = FHE.fromExternal(inputEuint64, inputProof);

        _userStake[msg.sender] = FHE.sub(_userStake[msg.sender], encAmount);
        _totalStake = FHE.sub(_totalStake, encAmount);

        FHE.allowThis(_userStake[msg.sender]);
        FHE.allow(_userStake[msg.sender], msg.sender);
        FHE.allowThis(_totalStake);
        FHE.allow(_totalStake, msg.sender);
    }

    // ---------------------------------------------------------------------
    // Mutations - accrual refreshers (granting ACL on results)
    // ---------------------------------------------------------------------
    /// @notice Refresh and persist the caller's accrued rewards (encrypted).
    /// @dev Also grants ACL to the caller to decrypt the updated handle off-chain.
    function refreshMyAccrued() external {
        _refreshGlobalAccrued();
        _refreshUserAccrued(msg.sender);

        // Ensure ACL on the persisted handle
        FHE.allowThis(_userAccrued[msg.sender]);
        FHE.allow(_userAccrued[msg.sender], msg.sender);
    }

    /// @notice Refresh and persist global accrued rewards (encrypted), granting ACL to the caller.
    function refreshGlobalAccrued() external {
        _refreshGlobalAccrued();
        FHE.allowThis(_totalAccruedRewards);
        FHE.allow(_totalAccruedRewards, msg.sender);
    }

    // ---------------------------------------------------------------------
    // Admin
    // ---------------------------------------------------------------------
    /// @notice Update APR in basis points. Example: 500 = 5.00% APR.
    /// @dev Public for demo; in real apps add proper access control.
    function setAprBasisPoints(uint64 newAprBps) external {
        aprBasisPoints = newAprBps;
    }

    // ---------------------------------------------------------------------
    // Internals
    // ---------------------------------------------------------------------
    function _refreshUserAccrued(address user) internal {
        uint256 last = _lastUpdate[user];
        uint256 nowTs = block.timestamp;

        // First time interaction: just mark timestamp
        if (last == 0) {
            _lastUpdate[user] = nowTs;
            return;
        }

        uint256 dt = nowTs - last;
        if (dt == 0) {
            return;
        }

        // rewardDelta = stake * aprBps/10000 * dt / YEAR
        euint64 rewardDelta = _calcAccrued(_userStake[user], dt);
        _userAccrued[user] = FHE.add(_userAccrued[user], rewardDelta);

        // Maintain ACL on user accrued
        FHE.allowThis(_userAccrued[user]);
        FHE.allow(_userAccrued[user], user);

        _lastUpdate[user] = nowTs;
    }

    function _refreshGlobalAccrued() internal {
        uint256 last = _globalLastUpdate;
        uint256 nowTs = block.timestamp;

        if (last == 0) {
            _globalLastUpdate = nowTs;
            return;
        }

        uint256 dt = nowTs - last;
        if (dt == 0) {
            return;
        }

        euint64 rewardDelta = _calcAccrued(_totalStake, dt);
        _totalAccruedRewards = FHE.add(_totalAccruedRewards, rewardDelta);
        _globalLastUpdate = nowTs;
    }

    /// @dev reward = stake * aprBps/10000 * dt / YEAR
    function _calcAccrued(euint64 stakeEnc, uint256 dt) internal returns (euint64) {
        // Multiply stake by APR (bps)
        euint64 step1 = FHE.mul(stakeEnc, FHE.asEuint64(aprBasisPoints));
        // Divide by 10_000 (plaintext divisor)
        euint64 step2 = FHE.div(step1, BASIS_POINTS_DENOMINATOR);
        // Multiply by elapsed seconds
        euint64 step3 = FHE.mul(step2, FHE.asEuint64(uint64(dt)));
        // Divide by seconds in a year (plaintext divisor)
        euint64 reward = FHE.div(step3, YEAR_IN_SECONDS);
        return reward;
    }
}


