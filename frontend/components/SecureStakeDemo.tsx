"use client";

import { useEffect, useMemo, useState } from "react";
import { useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useFhevm } from "@/fhevm/useFhevm";
import { useSecureStake } from "@/hooks/useSecureStake";

export function SecureStakeDemo() {
  const { storage: fhevmDecryptionSignatureStorage } = useInMemoryStorage();

  const {
    provider,
    chainId,
    accounts,
    isConnected,
    connect,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  } = useMetaMaskEthersSigner();

  const { instance: fhevmInstance, status: fhevmStatus, error: fhevmError } = useFhevm({
    provider,
    chainId,
    initialMockChains: { 31337: "http://localhost:8545" },
    enabled: true,
  });

  const ss = useSecureStake({
    instance: fhevmInstance,
    fhevmDecryptionSignatureStorage,
    eip1193Provider: provider,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  });

  const [amount, setAmount] = useState<number>(0);
  const [decTarget, setDecTarget] = useState<"stake" | "accrued" | "total">("stake");

  const canRun = useMemo(() => isConnected && fhevmStatus === "ready" && ss.contractAddress, [isConnected, fhevmStatus, ss.contractAddress]);

  useEffect(() => {
    if (!canRun) return;
  }, [canRun]);

  if (!isConnected) {
    return (
      <div className="card max-w-2xl mx-auto text-center">
        <div className="mb-6">
          <svg className="w-24 h-24 mx-auto mb-4 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <h2 className="text-3xl font-bold text-text-primary mb-2">Connect Your Wallet</h2>
          <p className="text-text-secondary mb-6">
            Please connect your MetaMask wallet to access the SecureStake platform and start staking securely.
          </p>
        </div>
        <button onClick={connect} className="btn-primary text-xl">
          <svg className="w-6 h-6 inline-block mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
          </svg>
          Connect MetaMask
        </button>
      </div>
    );
  }

  const getStatusBadgeClass = () => {
    if (fhevmStatus === "ready") return "status-ready";
    if (fhevmStatus === "error") return "status-error";
    return "status-loading";
  };

  return (
    <div className="space-y-6">
      {/* System Status */}
      <div className="card">
        <h2 className="text-2xl font-bold text-primary mb-4 flex items-center">
          <svg className="w-7 h-7 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
          </svg>
          System Status
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-background-lighter rounded-lg p-4">
            <div className="info-label mb-2">FHEVM Status</div>
            <div className="flex items-center">
              <span className={`status-badge ${getStatusBadgeClass()}`}>
                {fhevmStatus}
              </span>
            </div>
            {fhevmError && (
              <div className="mt-2 text-secondary text-sm">
                Error: {String(fhevmError.message ?? fhevmError)}
              </div>
            )}
          </div>
          <div className="bg-background-lighter rounded-lg p-4">
            <div className="info-label mb-2">Smart Contract</div>
            <div className="info-value text-sm font-mono break-all">
              {ss.contractAddress ? (
                <span className="text-green-400">{ss.contractAddress}</span>
              ) : (
                <span className="text-secondary">Not deployed</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Staking Actions */}
      <div className="card">
        <h2 className="text-2xl font-bold text-primary mb-4 flex items-center">
          <svg className="w-7 h-7 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" />
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z" clipRule="evenodd" />
          </svg>
          Staking Operations
        </h2>
        <div className="space-y-4">
          <div>
            <label className="info-label mb-2 block">Enter Amount</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              placeholder="Enter staking amount"
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <button 
              disabled={!ss.canStakeOrUnstake} 
              onClick={() => ss.stake(amount)}
              className="btn-primary"
            >
              <svg className="w-5 h-5 inline-block mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd" />
              </svg>
              Stake
            </button>
            <button 
              disabled={!ss.canStakeOrUnstake} 
              onClick={() => ss.unstake(amount)}
              className="btn-secondary"
            >
              <svg className="w-5 h-5 inline-block mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M5 10a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1z" clipRule="evenodd" />
              </svg>
              Unstake
            </button>
            <button 
              onClick={ss.refresh}
              className="btn-outline"
            >
              <svg className="w-5 h-5 inline-block mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
              </svg>
              Refresh
            </button>
            <button 
              onClick={ss.refreshMyAccrued}
              className="btn-outline"
            >
              <svg className="w-5 h-5 inline-block mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
              </svg>
              Refresh Rewards
            </button>
          </div>
          <div className="mt-2 space-y-1 text-sm text-white">
            <p><span className="font-semibold">Stake</span>: Lock the entered amount into the staking pool.</p>
            <p><span className="font-semibold">Unstake</span>: Withdraw the entered amount from your staked balance.</p>
            <p><span className="font-semibold">Refresh</span>: Update pool metrics and on-chain data shown above.</p>
            <p><span className="font-semibold">Refresh Rewards</span>: Fetch your latest accrued rewards handle/value.</p>
          </div>
        </div>
      </div>

      {/* Account Information */}
      <div className="card">
        <h2 className="text-2xl font-bold text-primary mb-4 flex items-center">
          <svg className="w-7 h-7 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
          </svg>
          Your Account Details
        </h2>
        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-background-lighter rounded-lg p-4">
            <div className="info-label mb-2">My Stake Handle</div>
            <div className="info-value text-sm font-mono">
              {ss.myStakeHandle ? (
                <span className="text-primary">{ss.myStakeHandle}</span>
              ) : (
                <span className="text-text-secondary">No stake yet</span>
              )}
            </div>
          </div>
          <div className="bg-background-lighter rounded-lg p-4">
            <div className="info-label mb-2">Rewards Handle</div>
            <div className="info-value text-sm font-mono">
              {ss.myAccruedHandle ? (
                <span className="text-primary">{ss.myAccruedHandle}</span>
              ) : (
                <span className="text-text-secondary">No rewards yet</span>
              )}
            </div>
          </div>
          <div className="bg-background-lighter rounded-lg p-4">
            <div className="info-label mb-2">Total Pool Stake</div>
            <div className="info-value text-sm font-mono">
              {ss.totalStakeHandle ? (
                <span className="text-primary">{ss.totalStakeHandle}</span>
              ) : (
                <span className="text-text-secondary">Loading...</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Decryption Panel */}
      <div className="card">
        <h2 className="text-2xl font-bold text-primary mb-4 flex items-center">
          <svg className="w-7 h-7 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
          </svg>
          Decrypt Confidential Data
        </h2>
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <label className="info-label mb-2 block">Select Data to Decrypt</label>
              <select 
                value={decTarget} 
                onChange={(e) => setDecTarget(e.target.value as any)}
                className="select-field w-full"
              >
                <option value="stake">My Stake Amount</option>
                <option value="accrued">My Accrued Rewards</option>
                <option value="total">Total Pool Stake</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                disabled={!ss.canDecrypt}
                onClick={() => ss.decryptHandle(
                  decTarget === "stake" ? ss.myStakeHandle : decTarget === "accrued" ? ss.myAccruedHandle : ss.totalStakeHandle
                )}
                className={ss.canDecrypt ? "btn-primary" : "btn-outline"}
              >
                <svg className="w-5 h-5 inline-block mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10 2a5 5 0 00-5 5v2a2 2 0 00-2 2v5a2 2 0 002 2h10a2 2 0 002-2v-5a2 2 0 00-2-2H7V7a3 3 0 015.905-.75 1 1 0 001.937-.5A5.002 5.002 0 0010 2z" />
                </svg>
                {ss.canDecrypt ? "Decrypt Value" : "No Data Available"}
              </button>
            </div>
          </div>
          
          {ss.clear !== null && (
            <div className="bg-gradient-to-r from-primary/10 to-secondary/10 border-2 border-primary/50 rounded-lg p-6">
              <div className="info-label mb-2">Decrypted Value</div>
              <div className="text-4xl font-bold text-primary mb-4">
                {String(ss.clear)}
              </div>
              {ss.clearHandle === ss.myAccruedHandle && (
                <div className="space-y-2 text-white">
                  <div className="flex justify-between items-center">
                    <span>Estimated Weekly Reward (20,000 stake):</span>
                    <span className="text-primary font-bold text-lg">{String(ss.estimatedAccrualOneWeekFor20000)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Annual Percentage Rate (APR):</span>
                    <span className="text-secondary font-bold text-lg">{ss.aprBps} bps</span>
                  </div>
                  <p className="text-sm leading-relaxed">
                    Formula: weekly_reward = principal × (APR_bps / 10,000) × (7 / 365). APR is annualized; rewards accrue linearly over time.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Status Messages */}
      {ss.message && (
        <div className="card bg-background-lighter border-2 border-primary/30">
          <div className="flex items-start">
            <svg className="w-6 h-6 text-primary mr-3 flex-shrink-0 mt-1" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
            <div>
              <div className="info-label mb-1">System Message</div>
              <div className="text-text-primary">{ss.message}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


