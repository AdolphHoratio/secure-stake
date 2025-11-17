"use client";

import { ethers } from "ethers";
import { useCallback, useEffect, useRef, useState } from "react";

export function useMetaMaskEthersSigner() {
  const [provider, setProvider] = useState<ethers.Eip1193Provider | undefined>(undefined);
  const [chainId, setChainId] = useState<number | undefined>(undefined);
  const [accounts, setAccounts] = useState<string[]>([]);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [ethersSigner, setEthersSigner] = useState<ethers.JsonRpcSigner | undefined>(undefined);
  const [ethersReadonlyProvider, setEthersReadonlyProvider] = useState<ethers.ContractRunner | undefined>(undefined);

  const sameChain = useRef<(cid: number | undefined) => boolean>(() => true);
  const sameSigner = useRef<(s: ethers.JsonRpcSigner | undefined) => boolean>(() => true);

  const connect = useCallback(async () => {
    const w = window as any;
    if (!w?.ethereum) {
      alert("MetaMask not found");
      return;
    }
    const eth = w.ethereum as ethers.Eip1193Provider;
    setProvider(eth);
    const browserProvider = new ethers.BrowserProvider(eth);
    const signer = await browserProvider.getSigner();
    const network = await browserProvider.getNetwork();
    const accs = await eth.request({ method: "eth_requestAccounts" });
    setAccounts(accs as string[]);
    setChainId(Number(network.chainId));
    setIsConnected(true);
    setEthersSigner(signer);
    setEthersReadonlyProvider(browserProvider);
  }, []);

  useEffect(() => {
    const w = window as any;
    if (!w?.ethereum) return;
    const eth = w.ethereum as ethers.Eip1193Provider & {
      on?: (event: string, handler: (...args: any[]) => void) => void;
      removeListener?: (event: string, handler: (...args: any[]) => void) => void;
    };
    const handleChainChanged = (cid: string) => {
      setChainId(parseInt(cid, 16));
    };
    const handleAccountsChanged = (accs: string[]) => {
      setAccounts(accs);
      setIsConnected(accs.length > 0);
    };
    eth.on?.("chainChanged", handleChainChanged);
    eth.on?.("accountsChanged", handleAccountsChanged);
    return () => {
      eth.removeListener?.("chainChanged", handleChainChanged);
      eth.removeListener?.("accountsChanged", handleAccountsChanged);
    };
  }, []);

  sameChain.current = (cid?: number) => cid === chainId;
  sameSigner.current = (s?: ethers.JsonRpcSigner) => s?.address === ethersSigner?.address;

  return {
    provider,
    chainId,
    accounts,
    isConnected,
    connect,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  } as const;
}


