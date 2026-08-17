import { useState } from "react";
import { useGetProfile, useGetBadges, useGetAlignment, useGetMissions, useGetOnboarding } from "@workspace/api-client-react";
import { useClerk } from "@clerk/react";
import { ProGate } from "@/components/pro-gate";
import { useProStatus } from "@/hooks/use-pro-status";
import { Skeleton } from "@/components/ui/skeleton";
import { Shield, Zap, Flame, Target, Dumbbell, Utensils, Award, Lock, Trophy, Star, LogOut, History, CheckCircle2 } from "lucide-react";
import { Progress } from "@/components/ui/progress";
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
import { Link } from "wouter";

const LEVEL_NAMES: Record<number, string> = {
  1: "Rookie", 2: "Rookie II", 3: "Rookie III",
  4: "Disciplined", 5: "Disciplined II", 6: "Disciplined III",
  7: "Warrior", 8: "Warrior II", 9: "Warrior III",
  10: "Elite", 20: "Elite II", 50: "Champion",
};

const ACTIVITY_CATEGORY_COLORS: Record<string, { text: string; bg: string; border: string }> = {
  movement:   { text: "text-orange-400",  bg: "bg-orange-400/10",  border: "border-orange-400/25" },
  strength:   { text: "text-blue-400",    bg: "bg-blue-400/10",    border: "border-blue-400/25"   },
  nutrition:  { text: "text-green-400",   bg: "bg-green-400/10",   border: "border-green-400/25"  },
  fitness:    { text: "text-yellow-400",  bg: "bg-yellow-400/10",  border: "border-yellow-400/25" },
  recovery:   { text: "text-purple-400",  bg: "bg-purple-400/10",  border: "border-purple-400/25" },
  discipline: { text: "text-red-400",     bg: "bg-red-400/10",     border: "border-red-400/25"    },
};
const DEFAULT_ACTIVITY_CAT = { text: "text-primary", bg: "bg-primary/10", border: "border-primary/25" };

function formatActivityDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - d.getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return `${diff}d ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

const IDENTITY_COLORS: Record<string, string> = {
  Civilian: "from-zinc-600 to-zinc-700",
  Cadet: "from-green-900 to-green-800",
  Operative: "from-green-700 to-green-600",
  Warrior: "from-green-600 to-emerald-500",
  Spartan: "from-emerald-500 to-green-400",
  Champion: "from-yellow-500 to-amber-400",
};

const IDENTITY_GLOW: Record<string, string> = {
  Civilian: "",
  Cadet: "shadow-[0_0_20px_rgba(0,255,0,0.15)]",
  Operative: "shadow-[0_0_30px_rgba(0,255,0,0.25)]",
  Warrior: "shadow-[0_0_40px_rgba(0,255,0,0.35)]",
  Spartan: "shadow-[0_0_50px_rgba(0,255,0,0.45)]",
  Champion: "shadow-[0_0_60px_rgba(251,191,36,0.6)]",
};

const BADGE_ICON_MAP: Record<string, React.ReactNode> = {
  target: <Target className="w-5 h-5" />,
  flame: <Flame className="w-5 h-5" />,
  zap: <Zap className="w-5 h-5" />,
  shield: <Shield className="w-5 h-5" />,
  dumbbell: <Dumbbell className="w-5 h-5" />,
  droplets: <Zap className="w-5 h-5" />,
  skull: <Award className="w-5 h-5" />,
  award: <Award className="w-5 h-5" />,
  moon: <Star className="w-5 h-5" />,
  swords: <Shield className="w-5 h-5" />,
  trophy: <Trophy className="w-5 h-5" />,
  activity: <Dumbbell className="w-5 h-5" />,
  flag: <Target className="w-5 h-5" />,
  "trending-up": <Zap className="w-5 h-5" />,
};

function AvatarSilhouette({ identity }: { identity: string }) {
  const gradient = IDENTITY_COLORS[identity] ?? IDENTITY_COLORS["Civilian"];
  const glow = IDENTITY_GLOW[identity] ?? "";
  const rings = identity === "Champion" ? 3 : identity === "Spartan" ? 2 : identity === "Warrior" ? 2 : 1;

  return (
    <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
      {rings >= 3 && (
        <div className={`absolute inset-0 rounded-full bg-gradient-to-br ${gradient} opacity-20 scale-125`} />
      )}
      {rings >= 2 && (
        <div className={`absolute inset-0 rounded-full bg-gradient-to-br ${gradient} opacity-30 scale-110`} />
      )}
      <div className={`w-32 h-32 rounded-full bg-gradient-to-br ${gradient} border-4 border-current flex items-center justify-center ${glow} relative z-10`}
        style={{ borderColor: identity === "Champion" ? "#f59e0b" : identity === "Civilian" ? "#52525b" : "#22c55e" }}>
        <span className="text-4xl font-black uppercase text-white/90 select-none">
          {identity === "Champion" ? "★" : identity === "Spartan" ? "Ψ" : identity === "Warrior" ? "⚔" : identity === "Operative" ? "◈" : identity === "Cadet" ? "▲" : "○"}
        </span>
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { data: profile, isLoading: profileLoading } = useGetProfile();
  const { data: badges, isLoading: badgesLoading } = useGetBadges();
  const { data: alignment } = useGetAlignment();
  const { data: missions, isLoading: missionsLoading } = useGetMissions();

  const identityName = profile?.identityName ?? "Civilian";

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500 pb-24">
      <header className="mb-4 pt-4">
        <p className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.4em] mb-3">INTEL DOSSIER</p>
        <h1 className="text-4xl md:text-5xl font-black uppercase tracking-tight text-white leading-none">
          Operative Profile
        </h1>
        <p className="text-[10px] text-primary uppercase tracking-[0.3em] font-black mt-3">IDENTITY · RANK · DISCIPLINE RECORD</p>
      </header>

      {profileLoading ? (
        <div className="space-y-6">
          <Skeleton className="h-48 rounded-3xl" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1,2,3,4].map(i => <Skeleton key={i} className="h-32 rounded-2xl" />)}
          </div>
        </div>
      ) : profile ? (
        <>
          {/* PROFILE HERO */}
          <div className="bg-card border border-primary/30 p-6 md:p-10 rounded-3xl relative overflow-hidden shadow-[0_0_40px_rgba(0,255,0,0.05)]">
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 blur-[80px] rounded-full pointer-events-none" />
            <div className="flex flex-col md:flex-row gap-8 items-center md:items-start relative z-10">
              <AvatarSilhouette identity={identityName} />
              <div className="flex-1 text-center md:text-left space-y-4 w-full">
                <div>
                  <h2 className="text-3xl font-black uppercase tracking-tight text-white">{profile.name}</h2>
                  <div className="text-primary font-bold tracking-widest uppercase text-sm mt-1 flex items-center justify-center md:justify-start gap-2">
                    <Award className="w-4 h-4" /> {profile.rank}{profile.rank !== identityName ? ` · ${identityName}` : ""}
                  </div>
                </div>
                <div className="bg-background/50 border border-border p-4 rounded-2xl space-y-2 max-w-md mx-auto md:mx-0">
                  <div className="flex justify-between items-center text-xs font-bold uppercase tracking-wider">
                    <span className="text-muted-foreground">Level {profile.level}</span>
                    <span className="text-primary">{profile.xp} XP</span>
                  </div>
                  <Progress value={profile.xpProgress} className="h-2 bg-white/[0.06]" indicatorClassName="bg-primary shadow-[0_0_12px_rgba(0,255,0,0.6)]" />
                  <div className="text-right text-[10px] text-muted-foreground uppercase tracking-widest">
                    {(profile.xpToNextLevel ?? 0) > 0
                      ? `${profile.xpToNextLevel} XP → ${(() => { const keys=[1,2,3,4,5,6,7,8,9,10,20,50]; const next=keys.find(k=>k>profile.level); return next?(LEVEL_NAMES[next]??`Lv.${next}`):"Max"; })()}`
                      : "Max Rank Achieved"}
                  </div>
                </div>
                {/* Identity progress */}
                <div className="bg-background/50 border border-border p-4 rounded-2xl space-y-2 max-w-md mx-auto md:mx-0">
                  <div className="flex justify-between items-center text-xs font-bold uppercase tracking-wider">
                    <span className="text-muted-foreground">Identity Progress</span>
                    <span className="text-primary">{profile.identityProgress}%</span>
                  </div>
                  <Progress value={profile.identityProgress} className="h-2 bg-white/[0.06]" indicatorClassName="bg-primary/80 shadow-[0_0_10px_rgba(0,255,0,0.45)]" />
                  {profile.nextIdentityName && (
                    <div className="text-right text-[10px] text-muted-foreground uppercase tracking-widest">
                      → {profile.nextIdentityName}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* FUTURE ALIGNMENT — the identity metric */}
          {alignment && (
            <div className="bg-card border border-primary/30 p-6 rounded-2xl relative overflow-hidden shadow-[0_0_30px_rgba(0,255,0,0.06)]">
              <div className="absolute top-0 right-0 w-40 h-40 bg-primary/10 blur-[60px] rounded-full pointer-events-none" />
              <div className="relative z-10 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Shield className="w-5 h-5 text-primary" />
                    <span className="text-xs uppercase font-bold tracking-widest text-primary/80">Future Alignment</span>
                  </div>
                  <div className="text-5xl font-black text-primary drop-shadow-[0_0_20px_rgba(0,255,0,0.4)] tabular-nums">
                    {alignment.futureAlignmentScore}%
                  </div>
                  <div className="text-xs text-muted-foreground uppercase tracking-widest mt-2">
                    {alignment.futureAlignmentScore >= 80 ? "Elite form — you're becoming that person" :
                     alignment.futureAlignmentScore >= 50 ? "On track — keep stacking proof" :
                     "Log meals & recovery to build alignment"}
                  </div>
                </div>
                <div className="text-right text-muted-foreground text-sm space-y-1.5 hidden md:block">
                  <div className="flex items-center justify-end gap-2">
                    <span className="text-[11px] uppercase tracking-wider">Nutrition</span>
                    <span className="text-sm font-black text-white w-10 text-right">{alignment.nutritionScore}%</span>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <span className="text-[11px] uppercase tracking-wider">Recovery</span>
                    <span className="text-sm font-black text-white w-10 text-right">{alignment.recoveryScore}%</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* DISCIPLINE SCORE — Featured */}
          <div className="bg-card border border-amber-500/30 p-6 rounded-2xl flex items-center justify-between shadow-[0_0_30px_rgba(251,191,36,0.05)]">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Award className="w-5 h-5 text-amber-400" />
                <span className="text-xs uppercase font-bold tracking-widest text-amber-400/80">Discipline Score</span>
              </div>
              <div className="text-5xl font-black text-amber-400 drop-shadow-[0_0_20px_rgba(251,191,36,0.4)]">
                {profile.disciplineScore}
              </div>
              <div className="text-xs text-muted-foreground uppercase tracking-widest mt-2">Permanent — Never Resets</div>
            </div>
            <div className="text-right text-muted-foreground text-sm space-y-1 hidden md:block">
              <div className="text-xs uppercase tracking-wider">Score Formula</div>
              <div className="text-[11px]">Streaks · Missions · Workouts</div>
              <div className="text-[11px]">Meals · Challenges</div>
            </div>
          </div>

          {/* LIFETIME STATS */}
          <div>
            <h2 className="text-xl font-black uppercase tracking-tight mb-4 flex items-center gap-2 text-white">
              <Trophy className="w-5 h-5 text-primary" /> Lifetime Statistics
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { icon: <Zap className="w-7 h-7 text-primary" />, value: profile.xp, label: "Total XP" },
                { icon: <Target className="w-7 h-7 text-primary" />, value: profile.completedMissions, label: "Missions Completed" },
                { icon: <Shield className="w-7 h-7 text-blue-400" />, value: profile.completedChallenges, label: "Challenges Won" },
                { icon: <Dumbbell className="w-7 h-7 text-green-400" />, value: profile.totalWorkoutsLogged, label: "Workouts Logged" },
                { icon: <Utensils className="w-7 h-7 text-yellow-400" />, value: profile.totalMealsLogged, label: "Meals Logged" },
                { icon: <Flame className="w-7 h-7 text-orange-500" />, value: profile.longestStreak, label: "Longest Streak" },
                { icon: <Flame className="w-7 h-7 text-orange-400" />, value: profile.streak, label: "Current Streak", sub: `Best: ${profile.bestStreak}` },
                { icon: <Award className="w-7 h-7 text-amber-400" />, value: profile.disciplineScore, label: "Discipline Score" },
              ].map((stat, i) => (
                <div key={i} className="bg-card border border-card-border p-5 rounded-2xl hover:border-primary/40 transition-colors group">
                  <div className="mb-3 group-hover:scale-110 transition-transform w-fit">{stat.icon}</div>
                  <div className="text-2xl font-black text-white">{stat.value}</div>
                  <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">{stat.label}</div>
                  {(stat as any).sub && <div className="text-xs text-primary/60 mt-1 font-bold uppercase">{(stat as any).sub}</div>}
                </div>
              ))}
            </div>
          </div>

          {/* MISSION ACTIVITY LOG */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-2 text-white">
                <History className="w-5 h-5 text-primary" /> Mission Log
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">
                Last 30 Missions
              </span>
            </div>

            {missionsLoading ? (
              <div className="space-y-2">
                {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-14 rounded-xl" />)}
              </div>
            ) : (() => {
              const completed = (missions ?? []).filter(m => m.completed).sort((a, b) => b.date.localeCompare(a.date));
              if (completed.length === 0) {
                return (
                  <div className="bg-card border border-card-border rounded-2xl p-8 text-center">
                    <CheckCircle2 className="w-8 h-8 text-muted-foreground/20 mx-auto mb-3" />
                    <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest">No missions secured yet.</p>
                    <p className="text-xs text-muted-foreground/60 mt-1">Complete today's directive to start your record.</p>
                  </div>
                );
              }
              return (
                <div className="bg-card border border-card-border rounded-2xl overflow-hidden divide-y divide-border">
                  {completed.map((m, i) => {
                    const cat = ACTIVITY_CATEGORY_COLORS[m.category?.toLowerCase()] ?? DEFAULT_ACTIVITY_CAT;
                    const dateLabel = formatActivityDate(m.date);
                    return (
                      <div
                        key={m.id}
                        className="flex items-center gap-3 px-4 py-3 hover:bg-white/[0.02] transition-colors animate-in fade-in duration-300"
                        style={{ animationDelay: `${i * 30}ms`, animationFillMode: "both" }}
                      >
                        {/* Completion indicator */}
                        <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                        </div>

                        {/* Mission info */}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-black text-white uppercase tracking-tight leading-none truncate">
                            {m.title}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${cat.bg} ${cat.text} ${cat.border}`}>
                              {m.category}
                            </span>
                            <span className="text-[10px] text-muted-foreground/60 font-bold uppercase tracking-wider">
                              {dateLabel}
                            </span>
                          </div>
                        </div>

                        {/* XP chip */}
                        <div className="flex items-center gap-1 bg-primary/10 border border-primary/20 rounded-lg px-2 py-1 shrink-0">
                          <Zap className="w-3 h-3 text-primary" />
                          <span className="text-[11px] font-black text-primary">+{m.xpReward}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {/* BADGE CABINET */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-2 text-white">
                <Star className="w-5 h-5 text-primary" /> Badge Cabinet
              </h2>
              <Link href="/badges" className="text-xs uppercase font-bold text-muted-foreground hover:text-primary transition-colors">
                View All →
              </Link>
            </div>

            {badgesLoading ? (
              <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
                {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-24 rounded-2xl" />)}
              </div>
            ) : badges && badges.length > 0 ? (
              <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
                {badges.slice(0, 10).map((badge) => (
                  <div
                    key={badge.id}
                    title={badge.description}
                    className={`p-4 rounded-2xl border flex flex-col items-center text-center gap-2 transition-all ${
                      badge.unlocked
                        ? "bg-primary/10 border-primary/30 shadow-[0_0_15px_rgba(0,255,0,0.05)]"
                        : "bg-card border-card-border opacity-40"
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${badge.unlocked ? "bg-primary/20 text-primary" : "bg-secondary text-muted-foreground relative"}`}>
                      {BADGE_ICON_MAP[badge.icon] ?? <Award className="w-5 h-5" />}
                      {!badge.unlocked && (
                        <div className="absolute inset-0 flex items-center justify-center bg-background/70 rounded-xl">
                          <Lock className="w-3 h-3 text-muted-foreground" />
                        </div>
                      )}
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-wide leading-tight text-center">
                      {badge.name}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {/* Pro-locked: Transformation Report */}
          <TransformationReportCard />

          {/* MISSION PROFILE */}
          <MissionProfileCard />

          {/* SESSION — sign out */}
          <SignOutSection />
        </>
      ) : null}
    </div>
  );
}

// ── Mission Profile edit card ─────────────────────────────────────────────────

const GOAL_LABELS: Record<string, string> = {
  lose_weight: "Lose Weight", build_muscle: "Build Muscle",
  improve_endurance: "Improve Endurance", improve_flexibility: "Improve Flexibility",
  general_fitness: "General Fitness", athletic_performance: "Athletic Performance",
};
const FREQ_LABELS: Record<string, string> = {
  "1_2x": "1–2× / week", "3_4x": "3–4× / week", "5_6x": "5–6× / week", daily: "Daily",
};
const STYLE_LABELS: Record<string, string> = {
  weights: "Weights", bodyweight: "Bodyweight", cardio: "Cardio", mixed: "Mixed", yoga_mobility: "Yoga/Mobility",
};
const EQUIP_LABELS: Record<string, string> = {
  none: "No equipment", minimal: "Minimal", home_gym: "Home gym", full_gym: "Full gym",
};

function MissionProfileCard() {
  const { data: onb, isLoading } = useGetOnboarding();

  if (isLoading) return null;
  if (!onb?.completed) return null;

  const rows = [
    onb.primaryGoal && { label: "Primary goal", value: GOAL_LABELS[onb.primaryGoal] ?? onb.primaryGoal },
    onb.experienceLevel && { label: "Experience", value: onb.experienceLevel.charAt(0).toUpperCase() + onb.experienceLevel.slice(1) },
    onb.trainingFrequency && { label: "Training frequency", value: FREQ_LABELS[onb.trainingFrequency] ?? onb.trainingFrequency },
    onb.trainingStyle && { label: "Style", value: STYLE_LABELS[onb.trainingStyle] ?? onb.trainingStyle },
    onb.equipment && { label: "Equipment", value: EQUIP_LABELS[onb.equipment] ?? onb.equipment },
    onb.injuryNotes && { label: "Limitations", value: onb.injuryNotes },
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <div className="bg-card border border-primary/20 rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-border">
        <div>
          <div className="text-[9px] font-black uppercase tracking-[0.3em] text-primary/60">Mission Profile</div>
          <div className="text-xs font-black uppercase tracking-wide text-white mt-0.5">Your fitness parameters</div>
        </div>
        <Link
          href="/onboarding"
          className="text-[10px] font-black uppercase tracking-widest text-primary hover:text-primary/80 transition-colors border border-primary/30 px-3 py-1.5 rounded-lg hover:border-primary/60"
        >
          Edit →
        </Link>
      </div>
      {rows.length > 0 ? (
        <div className="divide-y divide-border">
          {rows.map(r => (
            <div key={r.label} className="flex items-center justify-between px-5 py-3">
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{r.label}</span>
              <span className="text-xs font-black uppercase tracking-wide text-white">{r.value}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="px-5 py-4 text-xs text-muted-foreground">No profile data — tap Edit to complete setup.</div>
      )}
    </div>
  );
}

function SignOutSection() {
  const { signOut } = useClerk();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    await signOut({ redirectUrl: "/" });
  };

  return (
    <div className="bg-card border border-card-border p-5 rounded-2xl flex items-center justify-between gap-4">
      <div>
        <div className="text-xs font-black uppercase tracking-widest text-white">Session</div>
        <div className="text-[11px] text-muted-foreground uppercase tracking-wider mt-1">
          Active operative session
        </div>
      </div>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-500/30 bg-red-500/5 text-red-400 text-xs font-bold uppercase tracking-widest hover:bg-red-500/10 hover:border-red-500/50 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </AlertDialogTrigger>
        <AlertDialogContent className="bg-card border border-primary/20 rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white uppercase font-black tracking-tight flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" /> End Mission Session?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              You'll be signed out of Vital Sync. Your streak, XP, and progress are saved — just log back in to resume training.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-secondary border-card-border text-white hover:bg-secondary/80 uppercase text-xs font-bold tracking-widest">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleSignOut}
              disabled={isSigningOut}
              className="bg-red-500/90 hover:bg-red-500 text-white uppercase text-xs font-bold tracking-widest"
            >
              {isSigningOut ? "Signing Out..." : "Sign Out"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function TransformationReportCard() {
  const { openUpgrade } = useProStatus();

  return (
    <div className="mt-4">
      <div className="flex items-center gap-2 mb-3">
        <h2 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Transformation Report</h2>
        <div className="flex items-center gap-1 bg-amber-400/10 border border-amber-400/25 rounded-md px-1.5 py-0.5">
          <Trophy className="w-2.5 h-2.5 text-amber-400" />
          <span className="text-[8px] font-black text-amber-400 uppercase tracking-wider">Pro</span>
        </div>
      </div>

      <ProGate
        feature="Transformation Report"
        description="Weekly and monthly evolution reports showing exactly how far you've come"
        className="rounded-3xl"
      >
        <div className="bg-card border border-border rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black uppercase tracking-wide text-white">Monthly Evolution</p>
            <span className="text-[10px] text-muted-foreground">June 2026</span>
          </div>

          {/* Fake before/after stats */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Workouts Logged", before: 8, after: 19, unit: "" },
              { label: "Streak Record", before: 3, after: 11, unit: "d" },
              { label: "XP Earned", before: 320, after: 1240, unit: "" },
              { label: "Alignment", before: 42, after: 71, unit: "%" },
            ].map(({ label, before, after, unit }) => (
              <div key={label} className="bg-background border border-border rounded-xl p-3">
                <p className="text-[9px] text-muted-foreground uppercase tracking-wide mb-2">{label}</p>
                <div className="flex items-end gap-2">
                  <span className="text-xs text-muted-foreground line-through">{before}{unit}</span>
                  <span className="text-lg font-black text-primary">{after}{unit}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-primary/5 border border-primary/20 rounded-xl p-3">
            <p className="text-[9px] font-black uppercase tracking-widest text-primary mb-1">AI Analysis</p>
            <p className="text-xs text-muted-foreground italic leading-relaxed">
              "Significant improvement in consistency. Workout frequency increased 137%. Sleep deficit remains your primary performance limiter."
            </p>
          </div>
        </div>
      </ProGate>
    </div>
  );
}
