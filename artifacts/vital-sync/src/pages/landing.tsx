import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Target, Zap, Activity, Flame, Shield, TrendingUp } from "lucide-react";

export function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background relative overflow-hidden text-center">
      {/* Noise overlay */}
      <div className="fixed inset-0 pointer-events-none opacity-20 mix-blend-overlay bg-[url('https://grainy-gradients.vercel.app/noise.svg')]" />
      
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/20 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-3xl z-10 relative space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-1000">
        <div className="inline-flex items-center justify-center px-4 py-1.5 rounded-full border border-primary/30 bg-primary/10 text-primary text-sm font-semibold tracking-widest uppercase mb-4 shadow-[0_0_20px_rgba(0,255,0,0.2)]">
          <Zap className="w-4 h-4 mr-2" />
          Elite Performance Tracking
        </div>
        
        <h1 className="text-5xl md:text-7xl font-black tracking-tight text-white leading-tight uppercase font-sans">
          Level Up Your Fitness.<br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-primary/80 to-primary/50 drop-shadow-[0_0_30px_rgba(0,255,0,0.5)]">Build Discipline Daily.</span>
        </h1>
        
        <p className="text-xl md:text-2xl text-muted-foreground max-w-2xl mx-auto font-light">
          A ruthless daily mission system that turns fitness and discipline into a game you actually want to play. Earn XP, rank up, dominate.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-8">
          <Link href="/signup">
            <Button size="lg" className="w-full sm:w-auto h-16 px-10 text-lg font-bold bg-primary text-black hover:bg-primary/90 hover:shadow-[0_0_30px_rgba(0,255,0,0.4)] transition-all uppercase tracking-wider rounded-xl">
              Start Your Mission
            </Button>
          </Link>
          <Link href="/login">
            <Button size="lg" variant="outline" className="w-full sm:w-auto h-16 px-10 text-lg font-bold border-border hover:bg-accent/10 transition-all uppercase tracking-wider rounded-xl">
              Log In
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-6 pt-16">
          {[
            { icon: Target, title: "Daily Missions", desc: "Complete objectives to earn XP" },
            { icon: Flame, title: "Ruthless Streaks", desc: "Keep the momentum alive" },
            { icon: Activity, title: "Workout Logging", desc: "Track sets, reps, and PRs" },
            { icon: Shield, title: "Elite Challenges", desc: "30-day hardcore programs" },
            { icon: TrendingUp, title: "Rank Progression", desc: "Climb the leaderboards" },
            { icon: Zap, title: "AI Coach VIPER", desc: "Intense accountability" },
          ].map((feature, i) => (
            <div key={i} className="flex flex-col items-center text-center p-6 rounded-2xl bg-card border border-card-border hover:border-primary/50 transition-colors group">
              <div className="w-12 h-12 rounded-xl bg-background border border-border flex items-center justify-center mb-4 group-hover:scale-110 group-hover:bg-primary/10 transition-all">
                <feature.icon className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-bold text-lg text-white mb-2">{feature.title}</h3>
              <p className="text-sm text-muted-foreground">{feature.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
