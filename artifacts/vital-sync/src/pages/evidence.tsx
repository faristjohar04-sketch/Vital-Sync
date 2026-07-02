import { useGetEvidence, useGetStats } from "@workspace/api-client-react";
import { Shield, Utensils, Dumbbell, Droplets, Heart, Target, Sword, Zap, TrendingUp, Flame } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  utensils: Utensils,
  dumbbell: Dumbbell,
  droplets: Droplets,
  "heart-pulse": Heart,
  target: Target,
  sword: Sword,
};

const TYPE_COLOR: Record<string, string> = {
  meal: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
  workout: "text-primary bg-primary/10 border-primary/20",
  water_goal: "text-sky-400 bg-sky-400/10 border-sky-400/20",
  mobility: "text-rose-400 bg-rose-400/10 border-rose-400/20",
  mission: "text-primary bg-primary/10 border-primary/20",
  challenge: "text-amber-400 bg-amber-400/10 border-amber-400/20",
};

function EvidenceIcon({ type, icon }: { type: string; icon: string }) {
  const Icon = ICON_MAP[icon] ?? Zap;
  const color = TYPE_COLOR[type] ?? "text-muted-foreground bg-muted/10 border-border";
  return (
    <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center border", color)}>
      <Icon className="w-4 h-4" />
    </div>
  );
}

export function EvidencePage() {
  const { data, isLoading } = useGetEvidence();
  const { data: stats } = useGetStats();

  if (isLoading) {
    return (
      <div className="p-4 max-w-4xl mx-auto space-y-4 pb-24 pt-4">
        <Skeleton className="h-10 w-48 rounded-xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
      </div>
    );
  }

  const today = data?.today ?? [];
  const lifetime = data?.lifetime;
  const streak = data?.streak ?? 0;
  const futureAlignment = data?.futureAlignmentScore ?? 0;
  const nutritionScore = data?.nutritionScore ?? 0;
  const recoveryScore = data?.recoveryScore ?? 0;
  const todayXP = data?.todayXP ?? 0;

  return (
    <div className="p-4 max-w-4xl mx-auto space-y-5 pb-24 animate-in fade-in duration-500">
      {/* Header */}
      <header className="pt-4">
        <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
          <Shield className="w-8 h-8 text-primary" /> Promises Kept
        </h1>
        <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-1">
          Every promise you kept, permanently on record
        </p>
      </header>

      {/* Stats strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-card border border-primary/30 rounded-2xl p-3 text-center shadow-[0_0_15px_rgba(0,255,0,0.05)]">
          <Flame className="w-4 h-4 text-primary mx-auto mb-1" />
          <div className="text-2xl font-black text-white">{streak}</div>
          <div className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
            Promises Kept Streak
          </div>
        </div>
        <div className="bg-card border border-primary/30 rounded-2xl p-3 text-center shadow-[0_0_15px_rgba(0,255,0,0.05)]">
          <Shield className="w-4 h-4 text-primary mx-auto mb-1" />
          <div className="text-2xl font-black text-white">{futureAlignment}%</div>
          <div className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
            Future Align
          </div>
        </div>
        <div className="bg-card border border-primary/30 rounded-2xl p-3 text-center shadow-[0_0_15px_rgba(0,255,0,0.05)]">
          <Zap className="w-4 h-4 text-primary mx-auto mb-1" />
          <div className="text-2xl font-black text-primary">{(stats?.xp ?? 0).toLocaleString()}</div>
          <div className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
            Total XP
          </div>
        </div>
      </div>

      {/* Today alignment */}
      <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <TrendingUp className="w-4 h-4 text-primary" />
          <span className="text-xs font-black uppercase tracking-widest text-muted-foreground">
            Today's Alignment
          </span>
        </div>
        <div className="space-y-2">
          <div>
            <div className="flex justify-between text-xs font-bold mb-1">
              <span className="text-muted-foreground uppercase tracking-wider">Nutrition</span>
              <span className="text-white">{nutritionScore}%</span>
            </div>
            <div className="h-2 bg-white/5 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-700 shadow-[0_0_6px_rgba(0,255,0,0.4)]"
                style={{ width: `${nutritionScore}%` }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-xs font-bold mb-1">
              <span className="text-muted-foreground uppercase tracking-wider">Recovery</span>
              <span className="text-white">{recoveryScore}%</span>
            </div>
            <div className="h-2 bg-white/5 rounded-full overflow-hidden">
              <div
                className="h-full bg-rose-400 rounded-full transition-all duration-700"
                style={{ width: `${Math.min(100, recoveryScore)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Today's evidence */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-black uppercase tracking-widest text-muted-foreground">
            Today's Promises Kept
          </h2>
          {today.length > 0 && (
            <span className="text-[10px] font-bold text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full">
              {today.length} {today.length === 1 ? "promise" : "promises"}
            </span>
          )}
        </div>

        {today.length === 0 ? (
          <div className="bg-card border border-dashed border-border rounded-2xl p-8 text-center">
            <Shield className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground text-sm font-bold uppercase tracking-wider">
              No promises kept yet today
            </p>
            <p className="text-muted-foreground/50 text-xs mt-1">
              Log a meal, workout, or complete your recovery mission
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {today.map((item, i) => (
              <div
                key={i}
                className="flex items-center gap-3 bg-card border border-border rounded-xl px-4 py-3 hover:border-primary/20 transition-colors"
              >
                <EvidenceIcon type={item.type} icon={item.icon} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-white truncate">{item.label}</div>
                  <div className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                    {format(new Date(item.time), "h:mm a")}
                  </div>
                </div>
                <div className="text-sm font-black text-primary">+{item.xp} XP</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Lifetime evidence */}
      {lifetime && (
        <section>
          <h2 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">
            Lifetime Promises Kept
          </h2>
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            {[
              { icon: Utensils, label: "Meals Logged", value: lifetime.mealsLogged, color: "text-emerald-400" },
              { icon: Dumbbell, label: "Workouts Completed", value: lifetime.workoutsLogged, color: "text-primary" },
              { icon: Target, label: "Missions Completed", value: lifetime.missionsCompleted, color: "text-primary" },
              { icon: Sword, label: "Challenges Completed", value: lifetime.challengesCompleted, color: "text-amber-400" },
              { icon: Sword, label: "Challenge Days Done", value: lifetime.challengeDaysCompleted, color: "text-amber-400/70" },
            ].map((row, i, arr) => (
              <div
                key={row.label}
                className={cn(
                  "flex items-center justify-between px-4 py-3",
                  i < arr.length - 1 && "border-b border-border",
                )}
              >
                <div className="flex items-center gap-3">
                  <row.icon className={cn("w-4 h-4", row.color)} />
                  <span className="text-sm font-medium text-muted-foreground">{row.label}</span>
                </div>
                <span className="text-sm font-black text-white">{row.value}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
