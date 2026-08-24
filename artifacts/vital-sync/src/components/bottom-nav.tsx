import { Link, useLocation } from "wouter";
import { Home, Target, Sword, Utensils, Dumbbell, MessageSquare, User, Heart, Users, CheckCircle2, Shield, Crown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useGetStats, useGetTodayMission } from "@workspace/api-client-react";
import { useProStatus } from "@/hooks/use-pro-status";
import { isMissionCompletionConfirmedToday } from "@/lib/mission-completion-cache";
import { useUser } from "@clerk/react";

const navItems = [
  { href: "/dashboard", icon: Home, label: "Home" },
  { href: "/missions", icon: Target, label: "Missions" },
  { href: "/squad", icon: Users, label: "Squad" },
  { href: "/challenges", icon: Sword, label: "Challenges" },
  { href: "/meals", icon: Utensils, label: "Fuel" },
  { href: "/recovery", icon: Heart, label: "Recovery" },
  { href: "/workouts", icon: Dumbbell, label: "Workouts" },
  { href: "/evidence", icon: Shield, label: "Vault" },
  { href: "/coach", icon: MessageSquare, label: "Coach" },
  { href: "/profile", icon: User, label: "Profile" },
];

const MISSION_HREFS = new Set(["/dashboard", "/missions"]);

export function BottomNav() {
  const { user } = useUser();
  const [location] = useLocation();
  const { data: stats } = useGetStats();
  const { data: mission } = useGetTodayMission();
  const { isPro } = useProStatus();

  if (location === "/" || location === "/login" || location === "/signup") {
    return null;
  }

  const todayCompleted =
    stats?.todayCompleted === true ||
    mission?.completed === true ||
    isMissionCompletionConfirmedToday(mission?.id, user?.id);
  const hasStreak = (stats?.streak ?? 0) > 0;
  const isUrgent = !todayCompleted && hasStreak && new Date().getHours() >= 20;
  const showBadge = !todayCompleted;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-t border-border pb-safe">
      <div className="flex items-center justify-start px-2 py-2 max-w-md mx-auto overflow-x-auto scrollbar-none gap-1">
        {navItems.map((item) => {
          const isActive = location.startsWith(item.href);
          const isMissionItem = MISSION_HREFS.has(item.href);
          const showDot = isMissionItem && showBadge;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex flex-col items-center justify-center min-w-[52px] w-[52px] h-14 rounded-xl transition-all duration-200 shrink-0",
                isActive
                  ? "text-primary bg-primary/10 shadow-[0_0_15px_rgba(0,255,0,0.15)]"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/5"
              )}
            >
              <item.icon className={cn(
                "w-5 h-5 mb-1",
                isActive && "animate-pulse-slow",
                showDot && !isActive && (isUrgent ? "text-red-400" : "text-amber-400")
              )} />
              <span className="text-[9px] font-medium leading-none">{item.label}</span>

              {item.href === "/coach" && !isPro && (
                <span className="absolute top-1 right-1 flex items-center justify-center">
                  <Crown className="w-2.5 h-2.5 text-amber-400" />
                </span>
              )}

              {showDot && (
                <span className={cn(
                  "absolute top-1.5 right-1.5 w-2 h-2 rounded-full animate-pulse",
                  isUrgent ? "bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.8)]" : "bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.6)]"
                )} />
              )}

              {todayCompleted && isMissionItem && isActive && (
                <span className="absolute top-1.5 right-1.5">
                  <CheckCircle2 className="w-3 h-3 text-primary" />
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
