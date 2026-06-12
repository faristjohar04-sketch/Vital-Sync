import { createContext, useContext, useState, useCallback, ReactNode } from "react";

interface ProStatusContextValue {
  isPro: boolean;
  isUpgradeOpen: boolean;
  openUpgrade: () => void;
  closeUpgrade: () => void;
  activatePro: () => void;
}

const ProStatusContext = createContext<ProStatusContextValue>({
  isPro: false,
  isUpgradeOpen: false,
  openUpgrade: () => {},
  closeUpgrade: () => {},
  activatePro: () => {},
});

const PRO_KEY = "vs_pro_status";

export function ProStatusProvider({ children }: { children: ReactNode }) {
  const [isPro] = useState(() => {
    try { return localStorage.getItem(PRO_KEY) === "true"; } catch { return false; }
  });
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);

  const openUpgrade = useCallback(() => setIsUpgradeOpen(true), []);
  const closeUpgrade = useCallback(() => setIsUpgradeOpen(false), []);
  const activatePro = useCallback(() => {
    try { localStorage.setItem(PRO_KEY, "true"); } catch {}
    window.location.reload();
  }, []);

  return (
    <ProStatusContext.Provider value={{ isPro, isUpgradeOpen, openUpgrade, closeUpgrade, activatePro }}>
      {children}
    </ProStatusContext.Provider>
  );
}

export function useProStatus() {
  return useContext(ProStatusContext);
}
