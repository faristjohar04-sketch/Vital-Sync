import { Link } from "wouter";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Target, Zap, Flame, Shield, ChevronRight, Award, Skull, Star } from "lucide-react";

const LOOP_STEPS = [
  { icon: Target, label: "Receive Mission" },
  { icon: Zap, label: "Complete It" },
  { icon: Star, label: "Earn XP" },
  { icon: Flame, label: "Build Streak" },
  { icon: Shield, label: "Rank Up" },
];

export function LandingPage() {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return (
    <>
      <Helmet>
        <title>Vital Sync — Elite Performance &amp; Habit System</title>
        <meta name="description" content="Vital Sync turns your daily habits into an elite performance system. Complete missions, earn XP, build streaks, and rank up from Civilian to Champion." />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href={`${origin}/`} />
        <meta property="og:title" content="Vital Sync — Elite Performance &amp; Habit System" />
        <meta property="og:description" content="Vital Sync turns your daily habits into an elite performance system. Complete missions, earn XP, build streaks, and rank up from Civilian to Champion." />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={`${origin}/`} />
        <meta property="og:image" content={`${origin}/opengraph.jpg`} />
        <meta property="og:image:alt" content="Vital Sync — Elite Performance &amp; Habit System" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Vital Sync — Elite Performance &amp; Habit System" />
        <meta name="twitter:description" content="Vital Sync turns your daily habits into an elite performance system. Complete missions, earn XP, build streaks, and rank up from Civilian to Champion." />
        <meta name="twitter:image" content={`${origin}/opengraph.jpg`} />
      </Helmet>
      <div className="min-h-screen flex flex-col items-center p-6 bg-background relative overflow-hidden text-center">
      <div className="fixed inset-0 pointer-events-none opacity-20 mix-blend-overlay bg-[url('https://grainy-gradients.vercel.app/noise.svg')]" />
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-primary/15 blur-[140px] rounded-full pointer-events-none" />

      <div className="max-w-3xl z-10 relative space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-1000 pt-16">
        <div className="inline-flex items-center justify-center px-4 py-1.5 rounded-full border border-primary/30 bg-primary/10 text-primary text-sm font-semibold tracking-widest uppercase mb-4 shadow-[0_0_20px_rgba(0,255,0,0.2)]">
          <Zap className="w-4 h-4 mr-2" />
          Identity Driven Fitness
        </div>

        <h1 className="text-5xl md:text-7xl font-black tracking-tight leading-tight uppercase">
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-primary/80 to-primary/50 drop-shadow-[0_0_30px_rgba(0,255,0,0.5)]">
            Stay In Sync.
          </span>
        </h1>

        <p className="text-2xl md:text-3xl font-black tracking-tight text-white uppercase">
          Become The Exception.
        </p>

        <p className="text-base md:text-lg text-muted-foreground/70 max-w-2xl mx-auto font-light tracking-wide">
          Or Stay The Same.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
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

        {/* CORE LOOP */}
        <div className="pt-12">
          <div className="text-xs uppercase tracking-[0.3em] text-primary font-bold mb-6">The Core Loop</div>
          <div className="flex items-center justify-center gap-1 flex-wrap">
            {LOOP_STEPS.map((step, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="flex flex-col items-center gap-2 p-3 rounded-xl bg-card border border-card-border hover:border-primary/50 transition-colors min-w-[80px]">
                  <div className="w-9 h-9 rounded-lg bg-background border border-border flex items-center justify-center">
                    <step.icon className="w-4 h-4 text-primary" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wide text-center leading-tight">{step.label}</span>
                </div>
                {i < LOOP_STEPS.length - 1 && (
                  <ChevronRight className="w-4 h-4 text-primary/40 shrink-0" />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* FEATURES */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-6">
          {[
            { icon: Target, title: "Daily Missions", desc: "Military-style daily directives that earn XP" },
            { icon: Award, title: "Discipline Score", desc: "A permanent score that never resets" },
            { icon: Skull, title: "Boss Battles", desc: "7-day elite challenges. Defeat the enemy within." },
            { icon: Star, title: "Badge System", desc: "Earn badges that prove your discipline" },
          ].map((feature, i) => (
            <div key={i} className="flex flex-col items-center text-center p-5 rounded-2xl bg-card border border-card-border hover:border-primary/50 transition-colors group">
              <div className="w-11 h-11 rounded-xl bg-background border border-border flex items-center justify-center mb-3 group-hover:scale-110 group-hover:bg-primary/10 transition-all">
                <feature.icon className="w-5 h-5 text-primary" />
              </div>
              <h3 className="font-bold text-sm text-white mb-1">{feature.title}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">{feature.desc}</p>
            </div>
          ))}
        </div>

        {/* IDENTITY PREVIEW */}
        <div className="pt-8 pb-16">
          <div className="text-xs uppercase tracking-[0.3em] text-primary font-bold mb-4">Identity Progression</div>
          <div className="flex items-center justify-center gap-2 flex-wrap">
            {["Civilian", "Cadet", "Operative", "Warrior", "Spartan", "Champion"].map((rank, i) => (
              <div key={rank} className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider border transition-all ${
                i === 0 ? "bg-zinc-800 border-zinc-600 text-zinc-400" :
                i === 5 ? "bg-amber-500/20 border-amber-500/40 text-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.2)]" :
                "bg-primary/10 border-primary/30 text-primary"
              }`}>
                {rank}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
