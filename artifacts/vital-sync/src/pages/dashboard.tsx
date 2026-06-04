import { useGetStats, useGetTodayMission, useCompleteMission, getGetStatsQueryKey, getGetTodayMissionQueryKey, getGetProfileQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Flame, Shield, Target, Zap, ChevronRight, CheckCircle2 } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

export function DashboardPage() {
  const { data: stats, isLoading: statsLoading } = useGetStats();
  const { data: mission, isLoading: missionLoading } = useGetTodayMission();
  const completeMission = useCompleteMission();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isAnimatingXP, setIsAnimatingXP] = useState(false);

  const handleCompleteMission = () => {
    if (!mission) return;
    completeMission.mutate({ missionId: mission.id }, {
      onSuccess: (result) => {
        setIsAnimatingXP(true);
        setTimeout(() => setIsAnimatingXP(false), 2000);
        
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTodayMissionQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        
        toast({
          title: "Mission Accomplished!",
          description: `+${result.xpEarned} XP Earned. ${result.leveledUp ? 'LEVEL UP!' : ''}`,
          variant: "default",
          className: "border-primary bg-primary/10 text-primary",
        });
      }
    });
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
      <header className="flex justify-between items-end mb-8 pt-4">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-2">
            Status Report
          </h1>
          <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-1">Ready for action</p>
        </div>
      </header>

      {statsLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
      ) : stats ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-card p-4 rounded-2xl border border-card-border flex flex-col justify-between">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Zap className="w-4 h-4 text-primary" />
              <span className="text-xs uppercase font-bold tracking-wider">Level {stats.level}</span>
            </div>
            <div>
              <div className="text-2xl font-black">{stats.rank}</div>
              <div className="text-xs text-primary font-bold mt-1 uppercase">{stats.levelName}</div>
            </div>
          </div>
          
          <div className="bg-card p-4 rounded-2xl border border-card-border flex flex-col justify-between relative overflow-hidden group">
            <div className="absolute inset-0 bg-orange-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="flex items-center gap-2 text-muted-foreground mb-2 relative z-10">
              <Flame className="w-4 h-4 text-orange-500" />
              <span className="text-xs uppercase font-bold tracking-wider">Streak</span>
            </div>
            <div className="relative z-10">
              <div className="text-3xl font-black text-orange-500">{stats.streak} <span className="text-lg text-muted-foreground">Days</span></div>
            </div>
          </div>

          <div className="bg-card p-4 rounded-2xl border border-card-border flex flex-col justify-between col-span-2">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs uppercase font-bold tracking-wider text-muted-foreground">XP Progression</span>
              <span className={cn("text-xs font-bold text-primary transition-all", isAnimatingXP && "text-lg drop-shadow-[0_0_10px_rgba(0,255,0,0.8)] scale-110")}>
                {stats.xp} / {stats.xp + stats.xpToNextLevel}
              </span>
            </div>
            <Progress value={stats.xpProgress} className="h-3 bg-secondary" indicatorClassName="bg-primary shadow-[0_0_10px_rgba(0,255,0,0.5)]" />
            <div className="text-right text-[10px] uppercase tracking-widest text-muted-foreground mt-2">
              {stats.xpToNextLevel} XP to Next Level
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-8">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-2">
            <Target className="w-5 h-5 text-primary" /> Today's Primary Mission
          </h2>
          <Link href="/missions" className="text-xs uppercase font-bold text-muted-foreground hover:text-primary transition-colors flex items-center">
            View All <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {missionLoading ? (
          <Skeleton className="h-48 rounded-3xl" />
        ) : mission ? (
          <div className="bg-card border border-primary/30 p-6 md:p-8 rounded-3xl relative overflow-hidden shadow-[0_0_30px_rgba(0,255,0,0.05)]">
            <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
              <Shield className="w-32 h-32 text-primary" />
            </div>
            
            <div className="relative z-10">
              <div className="inline-flex items-center justify-center px-3 py-1 rounded-full border border-primary/50 bg-primary/20 text-primary text-xs font-bold uppercase tracking-wider mb-4">
                {mission.category} • +{mission.xpReward} XP
              </div>
              
              <h3 className="text-2xl md:text-3xl font-black uppercase leading-tight mb-2">{mission.title}</h3>
              <p className="text-muted-foreground mb-8 max-w-lg">{mission.description}</p>
              
              {mission.completed ? (
                <div className="inline-flex items-center px-6 py-3 rounded-xl bg-primary/20 text-primary border border-primary/50 font-bold uppercase tracking-wider">
                  <CheckCircle2 className="w-5 h-5 mr-2" /> Mission Accomplished
                </div>
              ) : (
                <Button 
                  size="lg" 
                  onClick={handleCompleteMission}
                  disabled={completeMission.isPending}
                  className="w-full sm:w-auto h-14 px-8 text-base font-bold bg-primary text-black hover:bg-primary/90 hover:shadow-[0_0_20px_rgba(0,255,0,0.4)] transition-all uppercase tracking-wider rounded-xl"
                >
                  {completeMission.isPending ? "Transmitting..." : "Complete Mission"}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-card border border-border p-8 rounded-3xl text-center">
            <p className="text-muted-foreground font-medium">No active mission for today. Stand by.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// Needed local CN utility since I imported it
function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}
