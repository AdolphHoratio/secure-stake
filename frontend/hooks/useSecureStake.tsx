"use client";

import { ethers } from "ethers";
import {
  RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { FhevmInstance } from "@/fhevm/fhevmTypes";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";
import { GenericStringStorage } from "@/fhevm/GenericStringStorage";

import { SecureStakeAddresses } from "@/abi/SecureStakeAddresses";
import { SecureStakeABI } from "@/abi/SecureStakeABI";

export type ClearValueType = { handle: string; clear: string | bigint | boolean };

type ContractInfoType = {
  abi: typeof SecureStakeABI.abi;
  address?: `0x${string}`;
  chainId?: number;
  chainName?: string;
};

function getContractByChainId(chainId: number | undefined): ContractInfoType {
  if (!chainId) {
    return { abi: SecureStakeABI.abi };
  }
  const entry = SecureStakeAddresses[chainId.toString() as keyof typeof SecureStakeAddresses];
  if (!entry || !("address" in entry) || entry.address === ethers.ZeroAddress) {
    return { abi: SecureStakeABI.abi, chainId };
  }
  return {
    address: entry?.address as `0x${string}` | undefined,
    chainId: entry?.chainId ?? chainId,
    chainName: entry?.chainName,
    abi: SecureStakeABI.abi,
  };
}

export const useSecureStake = (parameters: {
  instance: FhevmInstance | undefined;
  fhevmDecryptionSignatureStorage: GenericStringStorage;
  eip1193Provider: ethers.Eip1193Provider | undefined;
  chainId: number | undefined;
  ethersSigner: ethers.JsonRpcSigner | undefined;
  ethersReadonlyProvider: ethers.ContractRunner | undefined;
  sameChain: RefObject<(chainId: number | undefined) => boolean>;
  sameSigner: RefObject<(ethersSigner: ethers.JsonRpcSigner | undefined) => boolean>;
}) => {
  const { instance, fhevmDecryptionSignatureStorage, chainId, ethersSigner, ethersReadonlyProvider, sameChain, sameSigner } = parameters;

  const [myStakeHandle, setMyStakeHandle] = useState<string | undefined>(undefined);
  const [myAccruedHandle, setMyAccruedHandle] = useState<string | undefined>(undefined);
  const [totalStakeHandle, setTotalStakeHandle] = useState<string | undefined>(undefined);
  const [clearValue, setClearValue] = useState<ClearValueType | undefined>(undefined);
  const clearValueRef = useRef<ClearValueType>(undefined);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isDecrypting, setIsDecrypting] = useState<boolean>(false);
  const [isPendingTx, setIsPendingTx] = useState<boolean>(false);
  const [message, setMessage] = useState<string>("");
  const [aprBps, setAprBps] = useState<number>(0);

  const contractRef = useRef<ContractInfoType | undefined>(undefined);
  const isRefreshingRef = useRef<boolean>(isRefreshing);
  const isDecryptingRef = useRef<boolean>(isDecrypting);
  const isPendingTxRef = useRef<boolean>(isPendingTx);

  const contract = useMemo(() => {
    const c = getContractByChainId(chainId);
    contractRef.current = c;
    if (!c.address) {
      setMessage(`SecureStake not deployed for chainId=${chainId}.`);
    }
    return c;
  }, [chainId]);

  const canRefresh = useMemo(() => {
    return contract.address && ethersReadonlyProvider && !isRefreshing;
  }, [contract.address, ethersReadonlyProvider, isRefreshing]);

  const refresh = useCallback(() => {
    if (isRefreshingRef.current) return;
    if (!contractRef.current?.address || !ethersReadonlyProvider) {
      setMyStakeHandle(undefined);
      setMyAccruedHandle(undefined);
      setTotalStakeHandle(undefined);
      return;
    }
    isRefreshingRef.current = true;
    setIsRefreshing(true);

    const thisChainId = contractRef.current.chainId;
    const thisAddress = contractRef.current.address;
    const cReader = new ethers.Contract(thisAddress, contractRef.current.abi, ethersReadonlyProvider);
    const cForSender = ethersSigner ? new ethers.Contract(thisAddress, contractRef.current.abi, ethersSigner) : cReader;

    Promise.all([cForSender.getMyStake(), cForSender.getTotalStake(), cForSender.getMyAccruedStored(), cReader.aprBasisPoints()])
      .then(([s, t, a, apr]) => {
        if (sameChain.current(thisChainId) && thisAddress === contractRef.current?.address) {
          setMyStakeHandle(s);
          setTotalStakeHandle(t);
          setMyAccruedHandle(a);
          setAprBps(Number(apr));
        }
      })
      .finally(() => {
        isRefreshingRef.current = false;
        setIsRefreshing(false);
      });
  }, [ethersReadonlyProvider, ethersSigner, sameChain]);

  useEffect(() => { refresh(); }, [refresh]);

  const canDecrypt = useMemo(() => {
    return (
      contract.address && instance && ethersSigner && !isRefreshing && !isDecrypting && (myStakeHandle || myAccruedHandle || totalStakeHandle)
    );
  }, [contract.address, instance, ethersSigner, isRefreshing, isDecrypting, myStakeHandle, myAccruedHandle, totalStakeHandle]);

  const decryptHandle = useCallback((handle?: string) => {
    if (isRefreshingRef.current || isDecryptingRef.current) return;
    if (!contract.address || !instance || !ethersSigner || !handle) return;
    if (handle === clearValueRef.current?.handle) return;

    const thisChainId = chainId;
    const thisAddress = contract.address;
    const thisHandle = handle;
    const thisSigner = ethersSigner;

    isDecryptingRef.current = true;
    setIsDecrypting(true);
    setMessage("Start decrypt");

    const run = async () => {
      const isStale = () => thisAddress !== contractRef.current?.address || !sameChain.current(thisChainId) || !sameSigner.current(thisSigner);
      try {
        const sig = await FhevmDecryptionSignature.loadOrSign(
          instance,
          [thisAddress as `0x${string}`],
          ethersSigner,
          fhevmDecryptionSignatureStorage
        );
        if (!sig) {
          setMessage("Unable to build FHEVM decryption signature");
          return;
        }
        if (isStale()) { setMessage("Ignore FHEVM decryption"); return; }
        setMessage("Call FHEVM userDecrypt...");
        const res = await instance.userDecrypt(
          [{ handle: thisHandle, contractAddress: thisAddress }],
          sig.privateKey,
          sig.publicKey,
          sig.signature,
          sig.contractAddresses,
          sig.userAddress,
          sig.startTimestamp,
          sig.durationDays
        );
        setMessage("FHEVM userDecrypt completed!");
        if (isStale()) { setMessage("Ignore FHEVM decryption"); return; }
        const valueMap = res as unknown as Record<string, string | bigint | boolean>;
        setClearValue({ handle: thisHandle, clear: valueMap[thisHandle] });
        clearValueRef.current = { handle: thisHandle, clear: valueMap[thisHandle] };
      } finally {
        isDecryptingRef.current = false;
        setIsDecrypting(false);
      }
    };
    run();
  }, [chainId, contract.address, ethersSigner, fhevmDecryptionSignatureStorage, instance, sameChain, sameSigner]);

  const estimatedAccrualOneWeekFor20000 = useMemo(() => {
    // Follow contract formula: reward = stake * aprBps/10000 * dt / YEAR
    // Use integer arithmetic to match solidity truncation behavior
    const amount = 20000n;
    const apr = BigInt(aprBps);
    const BPS = 10000n;
    const WEEK = 7n * 24n * 60n * 60n; // 604800
    const YEAR = 365n * 24n * 60n * 60n; // 31536000
    if (apr === 0n) return 0n;
    const step1 = amount * apr;          // stake * aprBps
    const step2 = step1 / BPS;           // /10000
    const step3 = step2 * WEEK;          // * dt
    const reward = step3 / YEAR;         // / YEAR
    return reward;
  }, [aprBps]);

  const canStakeOrUnstake = useMemo(() => {
    return contract.address && instance && ethersSigner && !isPendingTx;
  }, [contract.address, instance, ethersSigner, isPendingTx]);

  const stakeOrUnstake = useCallback((value: number, op: "stake" | "unstake") => {
    if (isRefreshingRef.current || isPendingTxRef.current) return;
    if (!contract.address || !instance || !ethersSigner || value <= 0) return;

    const thisChainId = chainId;
    const thisAddress = contract.address;
    const thisSigner = ethersSigner;
    const c = new ethers.Contract(thisAddress, contract.abi, thisSigner);
    const valueAbs = value;
    const opMsg = op === "stake" ? `stake(${valueAbs})` : `unstake(${valueAbs})`;

    isPendingTxRef.current = true;
    setIsPendingTx(true);
    setMessage(`Start ${opMsg}...`);

    const run = async () => {
      const isStale = () => thisAddress !== contractRef.current?.address || !sameChain.current(thisChainId) || !sameSigner.current(thisSigner);
      try {
        await new Promise((r) => setTimeout(r, 100));
        const input = instance.createEncryptedInput(thisAddress, thisSigner.address);
        input.add64(BigInt(valueAbs));
        const enc = await input.encrypt();
        if (isStale()) { setMessage(`Ignore ${opMsg}`); return; }
        setMessage(`Call ${opMsg}...`);
        const tx = op === "stake" ? await c.stake(enc.handles[0], enc.inputProof) : await c.unstake(enc.handles[0], enc.inputProof);
        setMessage(`Wait for tx:${tx.hash}...`);
        const receipt = await tx.wait();
        setMessage(`${opMsg} completed status=${receipt?.status}`);
        if (isStale()) { setMessage(`Ignore ${opMsg}`); return; }
        refresh();
      } catch (e) {
        setMessage(`${opMsg} Failed! ${String((e as Error).message ?? e)}`);
      } finally {
        isPendingTxRef.current = false;
        setIsPendingTx(false);
      }
    };
    run();
  }, [chainId, contract.address, contract.abi, ethersSigner, instance, refresh, sameChain, sameSigner]);

  const refreshMyAccrued = useCallback(() => {
    if (!contract.address || !ethersSigner) return;
    const c = new ethers.Contract(contract.address, contract.abi, ethersSigner);
    setMessage("Refresh accrued...");
    c.refreshMyAccrued().then(() => {
      setMessage("Accrued refreshed");
      refresh();
    }).catch((e: unknown) => setMessage(`Refresh accrued failed: ${String((e as Error).message ?? e)}`));
  }, [contract.address, contract.abi, ethersSigner, refresh]);

  return {
    contractAddress: contract.address,
    canRefresh,
    refresh,
    canStakeOrUnstake,
    stake: (v: number) => stakeOrUnstake(v, "stake"),
    unstake: (v: number) => stakeOrUnstake(v, "unstake"),
    refreshMyAccrued,
    canDecrypt,
    decryptHandle,
    message,
    myStakeHandle,
    myAccruedHandle,
    totalStakeHandle,
    clear: clearValue?.clear,
    clearHandle: clearValue?.handle,
    aprBps,
    estimatedAccrualOneWeekFor20000,
    isDecrypting,
    isRefreshing,
    isPendingTx,
  } as const;
};


