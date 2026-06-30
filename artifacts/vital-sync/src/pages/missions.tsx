import { useState } from "react";
import {
  useGetMissions, useCompleteMission, useGetStats,
  getGetMissionsQueryKey, getGetStatsQueryKey, getGetProfileQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Target, CheckCircle2, Circle, Zap, Flame } from "lucide-react";
import { useActionReward } from "@/hooks/use-action-reward";
import { CATEGORY_COLORS } from "@/lib/category-colors";

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}

const LEVEL_NAMES: Record<number, string> = {
  1: "Rookie", 2: "Rookie II", 3: "Rookie III",
  4: "Disciplined", 5: "Disciplined II", 6: "Disciplined III",
  7: "Warrior", 8: "Warrior II", 9: "Warrior III",
  10: "Elite", 20: "Elite II", 50: "Champion",
};

export function MissionsPage() {
  const { data: missions, isLoading } = useGetMissions();
  const { data: stats } = useGetStats();
  const completeMission = useCompleteMission();
  const queryClient = useQueryClient();
  const { captureAndShow } = useActionReward();

  const [promotionData, setPromotionData] = useState<{ identity: string } | null>(null);
  const [levelUpData, setLevelUpData] = useState<{ level: number; levelName: string } | null>(null);
  const [completingId, setCompletingId] = useState<number | null>(null);
  const [justCompletedId, setJustCompletedId] = useState<number | null>(null);

  const handleComplete = (id: number, xpReward: number) => {
    setCompletingId(id);
    completeMission.mutate({ missionId: id }, {
      onSuccess: (result) => {
        setCompletingId(null);
        setJustCompletedId(id);

        captureAndShow({
          action: "Mission Secured",
          actionType: "mission",
          xp: result.xpEarned ?? xpReward,
          evidenceLabel: "Directive Executed — Evidence Added to Vault",
          alignmentType: "general",
        });

        queryClient.invalidateQueries({ queryKey: getGetMissionsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });

        if (result.promoted && result.newIdentity) {
          setTimeout(() => {
            setPromotionData({ identity: result.newIdentity! });
            setTimeout(() => setPromotionData(null), 4000);
          }, 300);
        } else if (result.leveledUp) {
          const levelName = LEVEL_NAMES[result.newLevel] ?? `Level ${result.newLevel}`;
          setTimeout(() => {
            setLevelUpData({ level: result.newLevel, levelName });
            setTimeout(() => setLevelUpData(null), 2800);
          }, 400);
        }

        setTimeout(() => setJustCompletedId(null), 2000);
      },
      onError: () => {
        setCompletingId(null);
      },
    });
  };

  const pending = missions?.filter(m => !m.completed) ?? [];
  const done = missions?.filter(m => m.completed) ?? [];

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-5 animate-in fade-in duration-500 pb-28">

      {/* PROMOTION OVERLAY — full screen, identity change */}
      {promotionData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 animate-in fade-in duration-300">
          <div className="text-center space-y-6 animate-in zoom-in-50 duration-500 px-8">
            <div className="text-xs uppercase tracking-[0.4em] text-primary font-bold">Vital Sync Command</div>
            <div className="text-5xl md:text-7xl font-black uppercase tracking-tight text-white drop-shadow-[0_0_60px_rgba(0,255,0,0.4)]">
              PROMOTION<br />GRANTED
            </div>
            <div className="w-32 h-1 bg-primary mx-auto shadow-[0_0_20px_rgba(0,255,0,0.8)]" />
            <div className="text-2xl md:text-3xl font-bold uppercase tracking-widest text-primary">
              NEW IDENTITY: {promotionData.identity}
            </div>
            <div className="text-sm text-muted-foreground uppercase tracking-widest animate-pulse">Updating records...</div>
          </div>
        </div>
      )}

      {/* LEVEL-UP OVERLAY — compact card, slides from top */}
      {levelUpData && (
        <div className="fixed top-0 left-0 right-0 z-50 flex justify-center pt-6 px-4 pointer-events-none">
          <div className="bg-[#080808] border border-primary/60 rounded-2xl px-8 py-5 shadow-[0_0_50px_rgba(0,255,0,0.25)] animate-in slide-in-from-top-4 fade-in duration-400 text-center max-w-xs w-full">
            <div className="text-[9px] font-black uppercase tracking-[0.4em] text-primary/70 mb-2">Vital Sync Command</div>
            <div className="text-3xl font-black uppercase tracking-tight text-white drop-shadow-[0_0_20px_rgba(0,255,0,0.5)]">
              LEVEL UP
            </div>
            <div className="w-12 h-0.5 bg-primary mx-auto my-2.5 shadow-[0_0_8px_rgba(0,255,0,0.8)]" />
            <div className="text-base font-bold uppercase tracking-widest text-primary">
              {levelUpData.levelName}
            </div>
            <div className="text-[9px] text-muted-foreground uppercase tracking-widest mt-1.5">
              Rank {levelUpData.level} Achieved
            </div>
          </div>
        </div>
      )}

      {/* HEADER */}
      <header className="pt-4">
        <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
          <Target className="w-8 h-8 text-primary" /> Active Missions
        </h1>
        <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-1">
          Execute directives to earn XP
        </p>

        {/* Summary strip */}
        {!isLoading && missions && missions.length > 0 && (
          <div className="flex items-center gap-3 mt-3">
            <div className="flex items-center gap-1.5 bg-white/[0.04] border border-white/8 rounded-xl px-3 py-1.5">
              <Circle className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs font-black text-white">{pending.length}</span>
              <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">Active</span>
            </div>
            <div className="flex items-center gap-1.5 bg-white/[0.04] border border-white/8 rounded-xl px-3 py-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
              <span className="text-xs font-black text-primary">{done.length}</span>
              <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">Secured</span>
            </div>
            {pending.length > 0 && (
              <div className="flex items-center gap-1.5 bg-primary/8 border border-primary/15 rounded-xl px-3 py-1.5 ml-auto">
                <Zap className="w-3.5 h-3.5 text-primary" />
                <span className="text-[9px] font-bold text-primary uppercase tracking-wider">
                  +{pending.reduce((s, m) => s + m.xpReward, 0)} XP available
                </span>
              </div>
            )}
          </div>
        )}
      </header>

      {/* IDENTITY STATS BAR — scoreboard effect before the work */}
      {stats && (
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-black/40 border border-white/8 rounded-xl px-3 py-3 flex flex-col items-center gap-1">
            <Flame className="w-4 h-4 text-orange-400" />
            <span className="text-lg font-black text-white leading-none">{stats.streak}</span>
            <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Day Streak</span>
          </div>
          <div className="bg-black/40 border border-white/8 rounded-xl px-3 py-3 flex flex-col items-center gap-1">
            <Zap className="w-4 h-4 text-primary" />
            <span className="text-lg font-black text-primary leading-none">{stats.xp.toLocaleString()}</span>
            <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Total XP</span>
          </div>
          <div className="bg-black/40 border border-white/8 rounded-xl px-3 py-3 flex flex-col items-center gap-1">
            <Target className="w-4 h-4 text-primary" />
            <span className="text-[13px] font-black text-white leading-none text-center">
              {LEVEL_NAMES[stats.level] ?? `Lv.${stats.level}`}
            </span>
            <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Rank</span>
          </div>
        </div>
      )}

      {/* MISSION LIST */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      ) : missions && missions.length > 0 ? (
        <div className="space-y-3">
          {/* PENDING MISSIONS — full emphasis */}
          {pending.map((mission, index) => {
            const isExecuting = completingId === mission.id;
            const justDone = justCompletedId === mission.id;
            return (
              <div
                key={mission.id}
                className={cn(
                  "bg-card border p-5 md:p-6 rounded-2xl transition-all duration-500 animate-in slide-in-from-bottom-4",
                  justDone
                    ? "border-primary/60 shadow-[0_0_30px_rgba(0,255,0,0.15)] scale-[1.01]"
                    : "border-card-border hover:border-primary/40"
                )}
                style={{ animationDelay: `${index * 80}ms`, animationFillMode: "both" }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex-1 space-y-2.5">
                    {/* Title row */}
                    <div className="flex items-start gap-3">
                      <div className={cn(
                        "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 transition-all duration-300",
                        justDone
                          ? "bg-primary/20 border-2 border-primary shadow-[0_0_10px_rgba(0,255,0,0.4)]"
                          : "bg-white/[0.04] border border-white/10"
                      )}>
                        {justDone
                          ? <CheckCircle2 className="w-4 h-4 text-primary" />
                          : <Circle className="w-4 h-4 text-muted-foreground" />
                        }
                      </div>
                      <div>
                        <h3 className="text-lg font-black uppercase tracking-tight text-white leading-snug">
                          {mission.title}
                        </h3>
                        <p className="text-muted-foreground text-sm mt-0.5 leading-relaxed">
                          {mission.description}
                        </p>
                      </div>
                    </div>

                    {/* Tags */}
                    <div className="pl-11 flex flex-wrap gap-1.5">
                      {(() => {
                        const cat = CATEGORY_COLORS[mission.category?.toUpperCase()] ?? { color: "text-muted-foreground", border: "border-white/10", bg: "bg-secondary" };
                        return (
                          <span className={cn("inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase border", cat.bg, cat.color, cat.border)}>
                            {mission.category}
                          </span>
                        );
                      })()}
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-primary/10 text-primary border border-primary/20">
                        <Zap className="w-3 h-3 mr-1" /> {mission.xpReward} XP
                      </span>
                    </div>
                  </div>

                  <Button
                    onClick={() => handleComplete(mission.id, mission.xpReward)}
                    disabled={isExecuting || completeMission.isPending}
                    className={cn(
                      "w-full sm:w-auto h-12 font-bold uppercase tracking-wider transition-all shrink-0",
                      isExecuting
                        ? "bg-primary text-black shadow-[0_0_20px_rgba(0,255,0,0.4)]"
                        : "bg-secondary hover:bg-primary hover:text-black hover:shadow-[0_0_15px_rgba(0,255,0,0.3)]"
                    )}
                  >
                    {isExecuting ? (
                      <span className="flex items-center gap-2">
                        <Flame className="w-4 h-4 animate-pulse" /> Executing...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Zap className="w-4 h-4" /> +{mission.xpReward} XP
                      </span>
                    )}
                  </Button>
                </div>
              </div>
            );
          })}

          {/* COMPLETED MISSIONS — below, dimmed */}
          {done.length > 0 && (
            <>
              <div className="flex items-center gap-3 pt-2">
                <div className="h-px flex-1 bg-border" />
                <span className="text-[9px] font-black uppercase tracking-[0.25em] text-muted-foreground/50">
                  Secured ({done.length})
                </span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <div className="space-y-2 opacity-50">
                {done.map((mission, index) => (
                  <div
                    key={mission.id}
                    className="bg-card border border-primary/10 p-4 rounded-2xl flex items-center gap-3 animate-in slide-in-from-bottom-2"
                    style={{ animationDelay: `${index * 60}ms`, animationFillMode: "both" }}
                  >
                    <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold uppercase tracking-tight text-primary/70 line-through truncate">
                        {mission.title}
                      </h3>
                      <span className="text-[9px] text-muted-foreground uppercase font-bold tracking-wider">
                        {mission.category} · +{mission.xpReward} XP
                      </span>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-primary/40 shrink-0" />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="bg-card border border-border p-12 rounded-3xl text-center">
          <Target className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
          <p className="text-muted-foreground font-bold uppercase tracking-widest">No active missions. Stand by.</p>
        </div>
      )}
    </div>
  );
}
