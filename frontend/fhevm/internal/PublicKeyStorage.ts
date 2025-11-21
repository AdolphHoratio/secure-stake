import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { FhevmInstanceConfig } from "../fhevmTypes";

type FhevmInstanceConfigPublicKey = FhevmInstanceConfig["publicKey"];
type FhevmInstanceConfigPublicParams = FhevmInstanceConfig["publicParams"];

type FhevmStoredPublicKey = {
  publicKeyId: string;
  publicKey: string;
};
type FhevmStoredPublicParams = {
  id: string;
  data: string;
};

interface PublicParamsDB extends DBSchema {
  publicKeyStore: {
    key: string;
    value: { acl: `0x${string}`; value: FhevmStoredPublicKey };
  };
  paramsStore: {
    key: string;
    value: { acl: `0x${string}`; value: FhevmStoredPublicParams };
  };
}

let __dbPromise: Promise<IDBPDatabase<PublicParamsDB>> | undefined = undefined;

async function _getDB(): Promise<IDBPDatabase<PublicParamsDB> | undefined> {
  if (__dbPromise) return __dbPromise;
  if (typeof window === "undefined") return undefined;
  __dbPromise = openDB<PublicParamsDB>("fhevm", 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("paramsStore")) {
        db.createObjectStore("paramsStore", { keyPath: "acl" });
      }
      if (!db.objectStoreNames.contains("publicKeyStore")) {
        db.createObjectStore("publicKeyStore", { keyPath: "acl" });
      }
    },
  });
  return __dbPromise;
}

export async function publicKeyStorageGet(aclAddress: `0x${string}`): Promise<{
  publicKey?: FhevmInstanceConfigPublicKey;
  publicParams: FhevmInstanceConfigPublicParams | null;
}> {
  const hexToBytes = (hex: string): Uint8Array => {
    const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
    const len = clean.length;
    if (len % 2 !== 0) throw new Error("Invalid hex length");
    const out = new Uint8Array(len / 2);
    for (let i = 0; i < len; i += 2) {
      out[i / 2] = parseInt(clean.slice(i, i + 2), 16);
    }
    return out;
  };

  const base64ToBytes = (input: string | Uint8Array): Uint8Array => {
    if (input instanceof Uint8Array) return input;
    if (typeof input !== "string") {
      throw new Error("Invalid encoded input: not a string or Uint8Array");
    }
    const s = input.trim();
    // hex?
    if (/^(0x)?[0-9a-fA-F]+$/.test(s)) {
      return hexToBytes(s);
    }
    // base64url normalize
    let b64 = s.replace(/-/g, "+").replace(/_/g, "/");
    const pad = b64.length % 4;
    if (pad === 2) b64 += "==";
    else if (pad === 3) b64 += "=";
    else if (pad !== 0) {
      // try fallback: treat as utf-8 string bytes
      return new TextEncoder().encode(s);
    }
    try {
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return bytes;
    } catch {
      // as a last resort, try hex again without 0x/padding assumptions
      try { return hexToBytes(s); } catch {}
      // or treat as utf-8
      return new TextEncoder().encode(s);
    }
  };
  const db = await _getDB();
  if (!db) return { publicParams: null };
  const storedPublicKey = await db.get("publicKeyStore", aclAddress);
  const storedPublicParams = await db.get("paramsStore", aclAddress);
  let publicKey: FhevmInstanceConfigPublicKey | undefined = undefined;
  let publicParams: FhevmInstanceConfigPublicParams | null = null;

  try {
    const pkId = storedPublicKey?.value?.publicKeyId;
    const pkData = storedPublicKey?.value?.publicKey;
    if (typeof pkId === "string" && typeof pkData === "string" && pkId.length > 0 && pkData.length > 0) {
      publicKey = { id: pkId, data: base64ToBytes(pkData) };
    }
  } catch {
    publicKey = undefined;
  }

  try {
    const ppId = storedPublicParams?.value?.id;
    const ppData = storedPublicParams?.value?.data;
    if (typeof ppId === "string" && typeof ppData === "string" && ppId.length > 0 && ppData.length > 0) {
      publicParams = { "2048": { publicParamsId: ppId, publicParams: base64ToBytes(ppData) } };
    }
  } catch {
    publicParams = null;
  }

  return { publicKey, publicParams };
}

export async function publicKeyStorageSet(
  aclAddress: `0x${string}`,
  publicKey: FhevmStoredPublicKey | null,
  publicParams: FhevmStoredPublicParams | null
) {
  const db = await _getDB();
  if (!db) return;
  if (publicKey) {
    await db.put("publicKeyStore", { acl: aclAddress, value: publicKey });
  }
  if (publicParams) {
    await db.put("paramsStore", { acl: aclAddress, value: publicParams });
  }
}


