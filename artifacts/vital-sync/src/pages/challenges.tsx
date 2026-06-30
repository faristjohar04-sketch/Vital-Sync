import {
  useGetChallenges, useGetBossBattles, useStartBossBattle, useCheckInBossBattle,
  getGetChallengesQueryKey, getGetBossBattlesQueryKey, getGetStatsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Sword, Flame, Dumbbell, Shield, ChevronRight, Skull, CheckCircle2, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { CATEGORY_COLORS } from "@/lib/category-colors";

export function ChallengesPage() {
  const { data: challenges, isLoading: challengesLoading } = useGetChallenges();
  const { data: bossBattles, isLoading: bossLoading } = useGetBossBattles();
  const startBoss = useStartBossBattle();
  const checkInBoss = useCheckInBossBattle();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const getIcon = (category: string) => {
    switch (category.toLowerCase()) {
      case "fat-loss":
      case "fat loss": return Flame;
      case "muscle-gain":
      case "muscle gain": return Dumbbell;
      case "discipline": return Shield;
      default: return Sword;
    }
  };

  const handleStartBoss = (bossId: number) => {
    startBoss.mutate({ bossId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetBossBattlesQueryKey() });
        toast({ title: "Boss Battle Started!", description: "The battle begins. No retreat.", className: "border-red-500/50 bg-red-500/10 text-red-400" });
      }
    });
  };

  const handleCheckIn = (bossId: number) => {
    checkInBoss.mutate({ bossId }, {
      onSuccess: (result) => {
        queryClient.invalidateQueries({ queryKey: getGetBossBattlesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        const msg = result.status === "completed"
          ? "BOSS DEFEATED! Badge and XP awarded."
          : `Day ${result.completedDays}/${result.durationDays} confirmed.`;
        toast({ title: "Check-In Recorded", description: msg, className: "border-primary bg-primary/10 text-primary" });
      }
    });
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-10 animate-in fade-in duration-500 pb-24">

      {/* BOSS BATTLES */}
      <section>
        <header className="mb-6 pt-4">
          <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
            <Skull className="w-8 h-8 text-red-500" /> Boss Battles
          </h1>
          <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-2">Defeat the enemy within</p>
        </header>

        {bossLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1,2].map(i => <Skeleton key={i} className="h-56 rounded-2xl" />)}
          </div>
        ) : bossBattles && bossBattles.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bossBattles.map((boss, index) => (
              <div
                key={boss.id}
                className="bg-card border border-red-500/20 hover:border-red-500/40 p-6 rounded-2xl transition-all duration-300 flex flex-col gap-4 relative overflow-hidden animate-in slide-in-from-bottom-4"
                style={{ animationDelay: `${index * 100}ms`, animationFillMode: 'both' }}
              >
                {/* Glow */}
                <div className="absolute top-0 right-0 p-6 opacity-5 pointer-events-none">
                  <Skull className="w-28 h-28 text-red-500" />
                </div>

                <div className="relative z-10">
                  <div className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-red-500/20 text-red-400 border border-red-500/30 mb-3">
                    Boss Battle
                  </div>
                  <h3 className="text-2xl font-black uppercase tracking-tight text-white mb-1">{boss.title}</h3>
                  <p className="text-muted-foreground text-sm mb-4">{boss.objective}</p>

                  <div className="flex flex-wrap gap-2 mb-4">
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold uppercase bg-primary/10 text-primary border border-primary/20">
                      <Zap className="w-3 h-3" /> {boss.xpReward} XP
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold uppercase bg-secondary text-muted-foreground">
                      {boss.durationDays} Days
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      Badge: {boss.badgeName}
                    </span>
                  </div>

                  {/* Status */}
                  {boss.status === "completed" ? (
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/20 text-primary border border-primary/30 font-bold uppercase tracking-wider text-sm">
                      <CheckCircle2 className="w-4 h-4" /> Boss Defeated
                    </div>
                  ) : boss.enrolled ? (
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-bold uppercase tracking-wider">
                          <span className="text-muted-foreground">Battle Progress</span>
                          <span className="text-red-400">{boss.completedDays}/{boss.durationDays}</span>
                        </div>
                        <Progress
                          value={(boss.completedDays / boss.durationDays) * 100}
                          className="h-2 bg-background border border-border"
                          indicatorClassName="bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"
                        />
                      </div>
                      <Button
                        onClick={() => handleCheckIn(boss.id)}
                        disabled={checkInBoss.isPending || boss.lastCheckIn === new Date().toISOString().split("T")[0]}
                        className="w-full h-10 bg-red-600 hover:bg-red-500 text-white font-bold uppercase tracking-wider transition-all text-sm"
                      >
                        {boss.lastCheckIn === new Date().toISOString().split("T")[0]
                          ? "Checked In Today"
                          : "Check In Today"}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      onClick={() => handleStartBoss(boss.id)}
                      disabled={startBoss.isPending}
                      className="w-full h-10 bg-red-600 hover:bg-red-500 text-white font-bold uppercase tracking-wider transition-all text-sm hover:shadow-[0_0_20px_rgba(239,68,68,0.4)]"
                    >
                      Challenge Boss
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-card border border-border p-8 rounded-2xl text-center">
            <p className="text-muted-foreground font-bold uppercase tracking-widest">No boss battles available.</p>
          </div>
        )}
      </section>

      {/* 30-DAY CHALLENGES */}
      <section>
        <header className="mb-6">
          <h2 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
            <Sword className="w-8 h-8 text-primary" /> Active Directives
          </h2>
          <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-2">Commit to a 30-day program</p>
        </header>

        {challengesLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1,2,3,4].map(i => <Skeleton key={i} className="h-48 rounded-2xl" />)}
          </div>
        ) : challenges && challenges.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {challenges.map((challenge, index) => {
              const Icon = getIcon(challenge.category);
              const progress = challenge.totalDays > 0 ? (challenge.completedDays / challenge.totalDays) * 100 : 0;
              const catColors = CATEGORY_COLORS[challenge.category?.toUpperCase()] ?? { color: "text-primary", border: "border-border", bg: "bg-background" };

              return (
                <Link key={challenge.id} href={`/challenges/${challenge.id}`}>
                  <div
                    className="bg-card border border-card-border hover:border-primary/50 p-6 rounded-2xl transition-all duration-300 flex flex-col h-full group cursor-pointer animate-in slide-in-from-bottom-4 relative overflow-hidden"
                    style={{ animationDelay: `${index * 100}ms`, animationFillMode: 'both' }}
                  >
                    <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-20 transition-opacity">
                      <Icon className={`w-24 h-24 ${catColors.color}`} />
                    </div>
                    <div className="relative z-10 flex-1">
                      <div className="flex justify-between items-start mb-4">
                        <div className={`w-12 h-12 rounded-xl border flex items-center justify-center group-hover:scale-110 transition-transform ${catColors.bg} ${catColors.border}`}>
                          <Icon className={`w-6 h-6 ${catColors.color}`} />
                        </div>
                        {challenge.enrolled ? (
                          <span className="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-bold uppercase bg-primary text-black">
                            Enrolled
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-bold uppercase bg-secondary text-muted-foreground">
                            Available
                          </span>
                        )}
                      </div>
                      <div className="mb-2">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${catColors.bg} ${catColors.color} ${catColors.border}`}>
                          {challenge.category}
                        </span>
                      </div>
                      <h3 className="text-xl font-bold uppercase tracking-tight text-white mb-2 group-hover:text-primary transition-colors">
                        {challenge.title}
                      </h3>
                      <p className="text-muted-foreground text-sm line-clamp-2">{challenge.description}</p>
                    </div>

                    {challenge.enrolled ? (
                      <div className="mt-6 space-y-2 relative z-10">
                        <div className="flex justify-between text-xs font-bold uppercase tracking-wider">
                          <span className="text-muted-foreground">Progress</span>
                          <span className="text-primary">{challenge.completedDays} / {challenge.totalDays}</span>
                        </div>
                        <Progress value={progress} className="h-2 bg-background border border-border" indicatorClassName="bg-primary shadow-[0_0_10px_rgba(0,255,0,0.5)]" />
                      </div>
                    ) : (
                      <div className="mt-6 flex items-center justify-between text-primary font-bold uppercase tracking-wider text-sm relative z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                        <span>View Intel</span>
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        ) : null}
      </section>
    </div>
  );
}
