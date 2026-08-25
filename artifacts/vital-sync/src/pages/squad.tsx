import { useState } from "react";
import {
  useGetSquads, useGetMySquad, useJoinSquad, useGetSquadLeaderboard,
  getGetMySquadQueryKey, getGetSquadsQueryKey, getGetSquadLeaderboardQueryKey,
  trackAnalyticsEvent,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, Trophy, Flame, CheckCircle2, Crown, Zap, Shield, Target } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}

function getSquadColors(color: string) {
  switch (color) {
    case "red":    return { text: "text-red-400",    border: "border-red-400/40",    bg: "bg-red-400/10",    glow: "shadow-[0_0_25px_rgba(248,113,113,0.08)]",  bar: "bg-red-400" };
    case "amber":  return { text: "text-amber-400",  border: "border-amber-400/40",  bg: "bg-amber-400/10",  glow: "shadow-[0_0_25px_rgba(251,191,36,0.08)]",   bar: "bg-amber-400" };
    case "violet": return { text: "text-violet-400", border: "border-violet-400/40", bg: "bg-violet-400/10", glow: "shadow-[0_0_25px_rgba(167,139,250,0.08)]",  bar: "bg-violet-400" };
    default:       return { text: "text-primary",    border: "border-primary/40",    bg: "bg-primary/10",    glow: "shadow-[0_0_25px_rgba(0,255,0,0.08)]",      bar: "bg-primary" };
  }
}

const RANK_ICONS = ["🥇", "🥈", "🥉", "4️⃣"];

export function SquadPage() {
  const { data: mySquad, isLoading: myLoading } = useGetMySquad();
  const { data: squads, isLoading: squadsLoading } = useGetSquads();
  const { data: leaderboard, isLoading: lbLoading } = useGetSquadLeaderboard();
  const joinSquad = useJoinSquad();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [joining, setJoining] = useState<number | null>(null);

  const handleJoin = (squadId: number, squadName: string) => {
    setJoining(squadId);
    joinSquad.mutate({ data: { squadId } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetMySquadQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetSquadsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetSquadLeaderboardQueryKey() });
        setJoining(null);
        void trackAnalyticsEvent("squad_joined");
        toast({
          title: `Joined ${squadName}`,
          description: "Your squad is counting on you. Complete today's mission.",
          className: "border-primary bg-primary/10 text-primary",
        });
      },
      onError: () => setJoining(null),
    });
  };

  const isLoading = myLoading || squadsLoading;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500 pb-24">
      <header className="flex justify-between items-end pt-4">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
            <Users className="w-8 h-8 text-primary" /> Squad
          </h1>
          <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-2">
            Accountability · Retention · Discipline
          </p>
        </div>
      </header>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      ) : !mySquad?.joined ? (
        /* ── SQUAD SELECTION ── */
        <div className="space-y-4">
          <div className="bg-card border border-primary/20 p-5 rounded-2xl">
            <div className="text-[10px] uppercase tracking-[0.3em] text-primary font-bold mb-1">Mission Briefing</div>
            <p className="text-white font-bold text-lg leading-tight mb-1">Choose your accountability squad.</p>
            <p className="text-muted-foreground text-sm">Every member and completion is real. Join a squad to build accountability together.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(squads ?? []).map((squad) => {
              const c = getSquadColors(squad.color);
              return (
                <div
                  key={squad.id}
                  className={cn(
                    "bg-card border p-6 rounded-2xl space-y-4 transition-all duration-300 hover:scale-[1.01]",
                    c.border, c.glow
                  )}
                >
                  <div>
                    <div className={cn("text-xs font-black uppercase tracking-widest mb-0.5", c.text)}>
                      {squad.memberCount === 0 ? "New squad" : `${squad.memberCount} Member${squad.memberCount === 1 ? "" : "s"}`}
                    </div>
                    <h3 className="text-xl font-black uppercase tracking-tight text-white">{squad.name}</h3>
                    <p className="text-muted-foreground text-sm mt-1">{squad.description}</p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] uppercase tracking-widest text-muted-foreground">
                      <span>Today's Completion</span>
                      <span className={c.text}>{squad.completionPct}%</span>
                    </div>
                    <Progress value={squad.completionPct} className="h-1.5 bg-secondary" indicatorClassName={c.bar} />
                    <div className="flex justify-between text-[10px] text-muted-foreground">
                       <span>{squad.memberCount === 0 ? "Be the first to join" : `${squad.completedToday}/${squad.memberCount} completed today`}</span>
                      <span className="flex items-center gap-1">
                        <Flame className="w-3 h-3" />{squad.weeklyStreak}d streak
                      </span>
                    </div>
                  </div>

                  <Button
                    onClick={() => handleJoin(squad.id, squad.name)}
                    disabled={joinSquad.isPending && joining === squad.id}
                    className={cn(
                      "w-full h-11 font-bold uppercase tracking-wider transition-all",
                      squad.color === "primary"
                        ? "bg-primary text-black hover:bg-primary/90 hover:shadow-[0_0_15px_rgba(0,255,0,0.3)]"
                        : squad.color === "red"
                        ? "bg-red-500 text-white hover:bg-red-400"
                        : squad.color === "amber"
                        ? "bg-amber-500 text-black hover:bg-amber-400"
                        : "bg-violet-500 text-white hover:bg-violet-400"
                    )}
                  >
                    {joining === squad.id ? "Joining..." : `Join ${squad.name.split(" ")[0]}`}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* ── MY SQUAD + STATS ── */
        <div className="space-y-6">
          {mySquad.squad && (() => {
            const squad = mySquad.squad!;
            const c = getSquadColors(squad.color);
            return (
              <>
                {/* My Squad Banner */}
                <div className={cn("bg-card border p-6 rounded-2xl relative overflow-hidden", c.border, c.glow)}>
                  <div className="absolute top-0 right-0 opacity-5 pointer-events-none p-4">
                    <Shield className="w-28 h-28" />
                  </div>
                  <div className="relative z-10">
                    <div className={cn("text-[10px] uppercase tracking-[0.3em] font-bold mb-1", c.text)}>Your Squad</div>
                    <h2 className="text-3xl font-black uppercase tracking-tight text-white mb-1">{squad.name}</h2>
                    <p className="text-muted-foreground text-sm mb-4">{squad.description}</p>

                    {/* Your contribution */}
                    {mySquad.squadContributionMessage && (
                      <div className={cn("flex items-center gap-2 rounded-xl border px-4 py-2.5 mb-3", c.border, c.bg)}>
                        <CheckCircle2 className={cn("w-4 h-4 shrink-0", c.text)} />
                        <p className={cn("text-xs font-bold uppercase tracking-wide", c.text)}>{mySquad.squadContributionMessage}</p>
                      </div>
                    )}

                    {/* Accountability message */}
                    {mySquad.accountabilityMessage && (
                      <div className={cn("border-l-2 pl-4 py-1 mb-4", c.border)}>
                        <p className={cn("text-sm font-bold italic", c.text)}>{mySquad.accountabilityMessage}</p>
                      </div>
                    )}

                    {/* Today's completion */}
                    <div className="space-y-2">
                      <div className="flex justify-between items-baseline">
                        <span className="text-[10px] uppercase tracking-widest text-muted-foreground">Members Completed Today</span>
                        <span className={cn("text-lg font-black tabular-nums", c.text)}>
                          {squad.completedToday}<span className="text-muted-foreground text-sm font-normal">/{squad.memberCount}</span>
                        </span>
                      </div>
                      <Progress
                        value={squad.completionPct}
                        className="h-3 bg-secondary"
                        indicatorClassName={cn(c.bar, "transition-all")}
                      />
                      <div className="flex justify-between text-[10px] uppercase tracking-widest text-muted-foreground">
                        <span>{squad.completionPct}% completion rate</span>
                        <span className="flex items-center gap-1">
                          <Flame className="w-3 h-3 text-orange-400" />{squad.weeklyStreak} day squad streak
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Stat Cards */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-card border border-card-border p-4 rounded-2xl text-center">
                    <Users className={cn("w-5 h-5 mx-auto mb-2", c.text)} />
                    <div className="text-2xl font-black text-white tabular-nums">{squad.completedToday}</div>
                    <div className="text-[9px] uppercase tracking-widest text-muted-foreground mt-1">Completed Today</div>
                  </div>
                  <div className="bg-card border border-card-border p-4 rounded-2xl text-center">
                    <Target className={cn("w-5 h-5 mx-auto mb-2", c.text)} />
                    <div className={cn("text-2xl font-black tabular-nums", c.text)}>{squad.completionPct}%</div>
                    <div className="text-[9px] uppercase tracking-widest text-muted-foreground mt-1">Completion Rate</div>
                  </div>
                  <div className="bg-card border border-card-border p-4 rounded-2xl text-center">
                    <Flame className="w-5 h-5 mx-auto mb-2 text-orange-400" />
                    <div className="text-2xl font-black text-orange-400 tabular-nums">{squad.weeklyStreak}</div>
                    <div className="text-[9px] uppercase tracking-widest text-muted-foreground mt-1">Day Streak</div>
                  </div>
                </div>

                {/* Switch squad option */}
                <button
                  className="text-[10px] uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors"
                  onClick={() => {
                    queryClient.setQueryData(getGetMySquadQueryKey(), { joined: false, squad: null, accountabilityMessage: null, squadContributionMessage: null });
                  }}
                >
                  Switch Squad →
                </button>
              </>
            );
          })()}

          {/* Weekly Leaderboard */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <h2 className="text-xl font-black uppercase tracking-tight">Weekly Leaderboard</h2>
            </div>

            {lbLoading ? (
              <div className="space-y-3">
                {[1,2,3,4].map(i => <Skeleton key={i} className="h-20 rounded-2xl" />)}
              </div>
            ) : (
              <div className="space-y-3">
                {(leaderboard ?? []).map((entry) => {
                  const c = getSquadColors(entry.squad.color);
                  const isMySquad = entry.squad.id === mySquad.squad?.id;
                  return (
                    <div
                      key={entry.squad.id}
                      className={cn(
                        "bg-card border p-4 rounded-2xl transition-all",
                        isMySquad ? cn(c.border, c.glow) : "border-card-border"
                      )}
                    >
                      <div className="flex items-center gap-4">
                        <div className="text-2xl w-8 text-center shrink-0">{RANK_ICONS[entry.rank - 1]}</div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={cn("font-black text-sm uppercase tracking-tight", isMySquad ? c.text : "text-white")}>
                              {entry.squad.name}
                            </span>
                            {isMySquad && (
                              <span className={cn("text-[9px] px-1.5 py-0.5 rounded font-bold uppercase border", c.text, c.border, c.bg)}>
                                You
                              </span>
                            )}
                            {entry.rank === 1 && <Crown className="w-3.5 h-3.5 text-amber-400" />}
                          </div>
                          <div className="flex items-center gap-3 text-[10px] text-muted-foreground uppercase tracking-widest">
                            <span className={cn("font-bold", isMySquad ? c.text : "text-white")}>{entry.weeklyCompletionPct}% weekly</span>
                            <span>·</span>
                            <span><Zap className="w-2.5 h-2.5 inline mr-0.5" />{entry.weeklyXp.toLocaleString()} XP</span>
                            <span>·</span>
                            <span>{entry.consistencyDays}/7 days</span>
                          </div>
                        </div>
                        <div className="shrink-0">
                          <Progress value={entry.weeklyCompletionPct} className="h-1.5 w-16 bg-secondary" indicatorClassName={c.bar} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Accountability messages footer */}
          <div className="border border-border rounded-2xl p-5 space-y-2">
            <div className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground font-bold">Squad Principles</div>
            {[
              "Complete today's mission to help your squad.",
              "Your squad is counting on you.",
              "Don't break the squad streak.",
              "Help your squad reach 100% completion.",
            ].map((msg) => (
              <div key={msg} className="flex items-start gap-2 text-sm text-muted-foreground">
                <CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />
                <span>{msg}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
