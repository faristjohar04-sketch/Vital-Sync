import { createContext, useContext, useState, useCallback, ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

interface ProStatusContextValue {
  isPro: boolean;
  isLoading: boolean;
  isUpgradeOpen: boolean;
  openUpgrade: () => void;
  closeUpgrade: () => void;
}

const ProStatusContext = createContext<ProStatusContextValue>({
  isPro: false,
  isLoading: true,
  isUpgradeOpen: false,
  openUpgrade: () => {},
  closeUpgrade: () => {},
});

async function fetchSubscriptionStatus(): Promise<{ isPro: boolean }> {
  try {
    const res = await fetch("/api/stripe/subscription");
    if (!res.ok) return { isPro: false };
    const data = await res.json();
    return { isPro: !!data.isPro };
  } catch {
    return { isPro: false };
  }
}

export function ProStatusProvider({ children }: { children: ReactNode }) {
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["stripe-subscription"],
    queryFn: fetchSubscriptionStatus,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const openUpgrade = useCallback(() => setIsUpgradeOpen(true), []);
  const closeUpgrade = useCallback(() => setIsUpgradeOpen(false), []);

  return (
    <ProStatusContext.Provider value={{
      isPro: data?.isPro ?? false,
      isLoading,
      isUpgradeOpen,
      openUpgrade,
      closeUpgrade,
    }}>
      {children}
    </ProStatusContext.Provider>
  );
}

export function useProStatus() {
  return useContext(ProStatusContext);
}
