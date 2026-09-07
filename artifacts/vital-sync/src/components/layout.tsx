import { ReactNode, useState } from "react";
import { BottomNav } from "./bottom-nav";
import { useClerk, useUser } from "@clerk/react";
import { LogOut, Shield, Flame, Zap } from "lucide-react";
import { Link, useLocation } from "wouter";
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
import { useGetStats, useGetTodayMission } from "@workspace/api-client-react";
import { MissionNudgeBanner } from "./mission-nudge-banner";
import { isMissionCompletionConfirmedToday } from "@/lib/mission-completion-cache";

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}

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

function PersistentStatsBar() {
  const { user } = useUser();
  const { data: stats } = useGetStats();
  const { data: mission } = useGetTodayMission();

  const streak = stats?.streak ?? 0;
  const level = stats?.level ?? 1;
  const xpProgress = stats?.xpProgress ?? 0;
  const xpToNextLevel = stats?.xpToNextLevel ?? 0;
  const todayCompleted =
    stats?.todayCompleted === true ||
    mission?.completed === true ||
    isMissionCompletionConfirmedToday(mission?.id, user?.id);
  const isUrgent = !todayCompleted && streak > 0 && new Date().getHours() >= 20;
  const hasStreak = streak > 0;

  return (
    <Link href="/profile">
      <div className="flex items-center gap-2 cursor-pointer group">
        {/* Streak chip */}
        <div className={cn(
          "flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-all duration-200",
          hasStreak
            ? isUrgent
              ? "border-red-500/40 bg-red-500/10 text-red-400 hover:border-red-500/60 hover:bg-red-500/15"
              : "border-amber-500/30 bg-amber-500/10 text-amber-400 hover:border-amber-500/50 hover:bg-amber-500/15"
            : "border-white/[0.06] bg-white/[0.03] text-muted-foreground hover:border-white/10 hover:bg-white/[0.05]"
        )}>
          <Flame className={cn(
            "w-3.5 h-3.5 shrink-0",
            isUrgent && "animate-pulse"
          )} />
          <span className="text-[11px] font-black tabular-nums leading-none">
            {streak > 0 ? `${streak}d` : "—"}
          </span>
        </div>

        {/* Level + XP progress chip */}
        <div className="flex flex-col gap-1 px-2.5 py-1.5 rounded-xl border border-primary/20 bg-primary/10 text-primary hover:border-primary/40 hover:bg-primary/15 transition-all duration-200 min-w-[80px]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <Zap className="w-3 h-3 shrink-0" />
              <span className="text-[11px] font-black tabular-nums leading-none">Lv.{level}</span>
            </div>
            <span className="text-[9px] font-bold tabular-nums leading-none text-primary/70">
              {xpProgress}%
            </span>
          </div>
          {/* Micro progress bar */}
          <div className="w-full h-[3px] rounded-full bg-primary/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-primary shadow-[0_0_4px_rgba(0,255,0,0.6)] transition-all duration-700"
              style={{ width: `${xpProgress}%` }}
            />
          </div>
          {xpToNextLevel > 0 && (
            <span className="text-[8px] font-bold leading-none text-primary/50 tabular-nums">
              {xpToNextLevel} XP to Lv.{level + 1}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function Layout({ children, topOffset = 0 }: { children: ReactNode; topOffset?: number }) {
  const [location] = useLocation();
  const isAuthPage = location === "/" || location === "/login" || location === "/signup";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col relative overflow-hidden">
      <div className="fixed inset-0 pointer-events-none z-[-1] bg-[radial-gradient(circle_at_50%_-20%,rgba(0,255,0,0.05),transparent_50%)]" />

      {!isAuthPage && (
        <header
          className="fixed left-0 right-0 z-40 px-3 py-2.5 flex items-center justify-between bg-background/80 backdrop-blur-md border-b border-white/[0.04]"
          style={{ top: topOffset }}
        >
          {/* Logo → dashboard */}
          <Link href="/dashboard">
            <div className="flex items-center gap-2 group cursor-pointer">
              {/* VS logo — screen blend dissolves black bg into the dark nav */}
              <img
                src={`${import.meta.env.BASE_URL}logo-vs.png`}
                alt="Vital Sync"
                className="w-9 h-9 object-contain flex-shrink-0 transition-all duration-300"
                style={{ mixBlendMode: 'screen' }}
              />
              <span className="text-[11px] font-black uppercase tracking-[0.2em] text-white/80 group-hover:text-white transition-colors hidden sm:inline">
                Vital <span className="text-primary">Sync</span>
              </span>
            </div>
          </Link>

          {/* Right: stats + sign out */}
          <div className="flex items-center gap-2">
            <PersistentStatsBar />
            <SignOutButton />
          </div>
        </header>
      )}

      <main
        className={cn("flex-1 pb-24 md:pb-6", !isAuthPage && "pt-14")}
        style={!isAuthPage && topOffset ? { paddingTop: `calc(3.5rem + ${topOffset}px)` } : undefined}
      >
        {!isAuthPage && <MissionNudgeBanner location={location} />}
        {children}
      </main>

      <BottomNav />
    </div>
  );
}
