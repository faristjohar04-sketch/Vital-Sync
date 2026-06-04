import { ReactNode } from "react";
import { BottomNav } from "./bottom-nav";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col relative overflow-hidden">
      {/* Background ambient light */}
      <div className="fixed inset-0 pointer-events-none z-[-1] bg-[radial-gradient(circle_at_50%_-20%,rgba(0,255,0,0.05),transparent_50%)]" />
      
      <main className="flex-1 pb-24 md:pb-6">
        {children}
      </main>
      
      <BottomNav />
    </div>
  );
}
