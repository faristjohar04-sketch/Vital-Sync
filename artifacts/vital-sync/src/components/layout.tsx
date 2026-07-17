import { ReactNode, useState } from "react";
import { BottomNav } from "./bottom-nav";
import { useClerk } from "@clerk/react";
import { LogOut, Shield } from "lucide-react";
import { useLocation } from "wouter";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

function SignOutButton() {
  const { signOut } = useClerk();
  const [isPending, setIsPending] = useState(false);

  const handleSignOut = async () => {
    setIsPending(true);
    await signOut({ redirectUrl: "/" });
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] text-muted-foreground text-[10px] font-bold uppercase tracking-widest hover:border-red-500/40 hover:text-red-400 hover:bg-red-500/5 transition-all"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent className="bg-card border border-primary/20 rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-white uppercase font-black tracking-tight flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" /> End Mission Session?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-muted-foreground">
            You'll be signed out of Vital Sync. Your streak, XP, and progress are saved — log back in to resume training.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="bg-secondary border-card-border text-white hover:bg-secondary/80 uppercase text-xs font-bold tracking-widest">
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleSignOut}
            disabled={isPending}
            className="bg-red-500/90 hover:bg-red-500 text-white uppercase text-xs font-bold tracking-widest"
          >
            {isPending ? "Signing Out…" : "Sign Out"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const isAuthPage = location === "/" || location === "/login" || location === "/signup";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col relative overflow-hidden">
      <div className="fixed inset-0 pointer-events-none z-[-1] bg-[radial-gradient(circle_at_50%_-20%,rgba(0,255,0,0.05),transparent_50%)]" />

      {!isAuthPage && (
        <header className="fixed top-0 right-0 z-40 p-3">
          <SignOutButton />
        </header>
      )}

      <main className="flex-1 pb-24 md:pb-6">
        {children}
      </main>

      <BottomNav />
    </div>
  );
}
