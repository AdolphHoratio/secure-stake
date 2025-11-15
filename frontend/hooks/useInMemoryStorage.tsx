"use client";

import { createContext, useContext, useState } from "react";
import { GenericStringInMemoryStorage, GenericStringStorage } from "@/fhevm/GenericStringStorage";

type UseInMemoryStorageState = { storage: GenericStringStorage } | undefined;
const InMemoryStorageContext = createContext<UseInMemoryStorageState>(undefined);

type Props = { children: React.ReactNode };

export const InMemoryStorageProvider: React.FC<Props> = ({ children }) => {
  const [storage] = useState<GenericStringStorage>(new GenericStringInMemoryStorage());
  return (
    <InMemoryStorageContext.Provider value={{ storage }}>
      {children}
    </InMemoryStorageContext.Provider>
  );
};

export const useInMemoryStorage = () => {
  const ctx = useContext(InMemoryStorageContext);
  if (!ctx) {
    throw new Error("useInMemoryStorage must be used within a InMemoryStorageProvider");
  }
  return ctx;
};


