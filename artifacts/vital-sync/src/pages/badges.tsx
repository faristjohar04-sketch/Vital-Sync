import { useGetBadges } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Shield, Zap, Flame, Target, Dumbbell, Award, Lock, Trophy, Star, CheckCircle2 } from "lucide-react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";

const BADGE_ICON_MAP: Record<string, React.ReactNode> = {
  target: <Target className="w-6 h-6" />,
  flame: <Flame className="w-6 h-6" />,
  zap: <Zap className="w-6 h-6" />,
  shield: <Shield className="w-6 h-6" />,
  dumbbell: <Dumbbell className="w-6 h-6" />,
  droplets: <Zap className="w-6 h-6" />,
  skull: <Award className="w-6 h-6" />,
  award: <Award className="w-6 h-6" />,
  moon: <Star className="w-6 h-6" />,
  swords: <Shield className="w-6 h-6" />,
  trophy: <Trophy className="w-6 h-6" />,
  activity: <Dumbbell className="w-6 h-6" />,
  flag: <Target className="w-6 h-6" />,
  "trending-up": <Zap className="w-6 h-6" />,
};

export function BadgesPage() {
  const { data: badges, isLoading } = useGetBadges();

  const unlocked = badges?.filter((b) => b.unlocked) ?? [];
  const locked = badges?.filter((b) => !b.unlocked) ?? [];

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500 pb-24">
      <div className="pt-4">
        <Link href="/profile" className="inline-flex items-center text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors mb-6">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Profile
        </Link>
        <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3 mt-2">
          <Star className="w-8 h-8 text-primary" /> Badge Cabinet
        </h1>
        <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-2">
          Proof of your discipline
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1,2,3,4,5,6,7,8].map(i => <Skeleton key={i} className="h-40 rounded-2xl" />)}
        </div>
      ) : (
        <>
          {unlocked.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <CheckCircle2 className="w-5 h-5 text-primary" />
                <h2 className="text-base font-black uppercase tracking-wider text-primary">Earned ({unlocked.length})</h2>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {unlocked.map((badge) => (
                  <div
                    key={badge.id}
                    className="bg-primary/10 border border-primary/30 p-5 rounded-2xl flex flex-col items-center text-center gap-3 shadow-[0_0_20px_rgba(0,255,0,0.05)] hover:shadow-[0_0_30px_rgba(0,255,0,0.1)] transition-all"
                  >
                    <div className="w-14 h-14 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center text-primary">
                      {BADGE_ICON_MAP[badge.icon] ?? <Award className="w-6 h-6" />}
                    </div>
                    <div>
                      <div className="text-sm font-black uppercase tracking-wide text-white mb-1">{badge.name}</div>
                      <div className="text-[11px] text-muted-foreground leading-relaxed">{badge.description}</div>
                    </div>
                    {badge.unlockedAt && (
                      <div className="text-[10px] text-primary/60 uppercase tracking-widest">
                        {new Date(badge.unlockedAt).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {locked.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Lock className="w-5 h-5 text-muted-foreground" />
                <h2 className="text-base font-black uppercase tracking-wider text-muted-foreground">Locked ({locked.length})</h2>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {locked.map((badge) => (
                  <div
                    key={badge.id}
                    className="bg-card border border-card-border p-5 rounded-2xl flex flex-col items-center text-center gap-3 opacity-50"
                  >
                    <div className="w-14 h-14 rounded-xl bg-secondary border border-border flex items-center justify-center text-muted-foreground relative">
                      {BADGE_ICON_MAP[badge.icon] ?? <Award className="w-6 h-6" />}
                      <div className="absolute inset-0 flex items-center justify-center bg-background/80 rounded-xl">
                        <Lock className="w-4 h-4 text-muted-foreground" />
                      </div>
                    </div>
                    <div>
                      <div className="text-sm font-black uppercase tracking-wide text-muted-foreground mb-1">{badge.name}</div>
                      <div className="text-[11px] text-muted-foreground/70 leading-relaxed">{badge.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
