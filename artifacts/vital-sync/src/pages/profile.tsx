import { useGetProfile, useGetStats } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Shield, Zap, Flame, Target, Dumbbell, Utensils, Award } from "lucide-react";
import { Progress } from "@/components/ui/progress";

export function ProfilePage() {
  const { data: profile, isLoading: profileLoading } = useGetProfile();
  const { data: stats, isLoading: statsLoading } = useGetStats();

  const isLoading = profileLoading || statsLoading;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500 pb-24">
      <header className="mb-4 pt-4">
        <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
          <Shield className="w-8 h-8 text-primary" /> Operative Profile
        </h1>
      </header>

      {isLoading ? (
        <div className="space-y-6">
          <Skeleton className="h-48 rounded-3xl" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1,2,3,4].map(i => <Skeleton key={i} className="h-32 rounded-2xl" />)}
          </div>
        </div>
      ) : profile && stats ? (
        <>
          <div className="bg-card border border-primary/30 p-6 md:p-10 rounded-3xl relative overflow-hidden shadow-[0_0_40px_rgba(0,255,0,0.05)]">
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 blur-[80px] rounded-full pointer-events-none" />
            
            <div className="flex flex-col md:flex-row gap-8 items-center md:items-start relative z-10">
              <div className="w-32 h-32 rounded-full border-4 border-primary bg-background flex items-center justify-center shadow-[0_0_30px_rgba(0,255,0,0.2)] shrink-0">
                <span className="text-5xl font-black text-primary uppercase">{profile.name.substring(0,2)}</span>
              </div>
              
              <div className="flex-1 text-center md:text-left space-y-4 w-full">
                <div>
                  <h2 className="text-3xl font-black uppercase tracking-tight text-white">{profile.name}</h2>
                  <div className="text-primary font-bold tracking-widest uppercase text-sm mt-1 flex items-center justify-center md:justify-start gap-2">
                    <Award className="w-4 h-4" /> {profile.rank}
                  </div>
                </div>

                <div className="bg-background/50 border border-border p-4 rounded-xl space-y-2 max-w-md mx-auto md:mx-0">
                  <div className="flex justify-between items-center text-xs font-bold uppercase tracking-wider">
                    <span className="text-muted-foreground">Level {profile.level}</span>
                    <span className="text-primary">{profile.xp} XP</span>
                  </div>
                  <Progress value={profile.xpProgress} className="h-2 bg-secondary" indicatorClassName="bg-primary shadow-[0_0_10px_rgba(0,255,0,0.5)]" />
                  <div className="text-right text-[10px] text-muted-foreground uppercase tracking-widest">
                    Next Level: {profile.xpToNextLevel} XP needed
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-card border border-card-border p-5 rounded-2xl hover:border-primary/50 transition-colors group">
              <Flame className="w-8 h-8 text-orange-500 mb-3 group-hover:scale-110 transition-transform" />
              <div className="text-3xl font-black text-white">{profile.streak}</div>
              <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">Current Streak</div>
              <div className="text-xs text-orange-500/70 mt-2 font-bold uppercase">Best: {profile.bestStreak}</div>
            </div>

            <div className="bg-card border border-card-border p-5 rounded-2xl hover:border-primary/50 transition-colors group">
              <Target className="w-8 h-8 text-primary mb-3 group-hover:scale-110 transition-transform" />
              <div className="text-3xl font-black text-white">{profile.completedMissions}</div>
              <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">Missions Done</div>
            </div>

            <div className="bg-card border border-card-border p-5 rounded-2xl hover:border-primary/50 transition-colors group">
              <Shield className="w-8 h-8 text-blue-500 mb-3 group-hover:scale-110 transition-transform" />
              <div className="text-3xl font-black text-white">{profile.completedChallenges}</div>
              <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">Challenges Won</div>
            </div>

            <div className="bg-card border border-card-border p-5 rounded-2xl hover:border-primary/50 transition-colors group">
              <Zap className="w-8 h-8 text-yellow-400 mb-3 group-hover:scale-110 transition-transform" />
              <div className="text-3xl font-black text-white">{stats.totalMissions}</div>
              <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">Total Actions</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
             <div className="bg-card border border-card-border p-6 rounded-2xl flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Utensils className="w-5 h-5 text-primary" />
                    <h3 className="font-bold uppercase tracking-wider text-sm text-muted-foreground">Meals Tracked</h3>
                  </div>
                  <div className="text-2xl font-black text-white">{stats.mealsToday} Today</div>
                </div>
             </div>

             <div className="bg-card border border-card-border p-6 rounded-2xl flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Dumbbell className="w-5 h-5 text-primary" />
                    <h3 className="font-bold uppercase tracking-wider text-sm text-muted-foreground">Workouts</h3>
                  </div>
                  <div className="text-2xl font-black text-white">{stats.workoutsThisWeek} This Week</div>
                </div>
             </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
