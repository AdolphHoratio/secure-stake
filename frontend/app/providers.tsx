"use client";

import { InMemoryStorageProvider } from "@/hooks/useInMemoryStorage";
import { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return <InMemoryStorageProvider>{children}</InMemoryStorageProvider>;
}


