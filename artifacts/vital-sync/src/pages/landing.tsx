import { Link } from "wouter";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import {
  Target, Zap, Flame, Shield, ChevronRight, Award, Skull, Star,
  Dumbbell, Salad, Moon, TrendingUp, BarChart3, CheckCircle2,
  Brain, Calendar, Trophy, RefreshCw, ChevronDown,
} from "lucide-react";
import { useState, Suspense, lazy } from "react";

// Lazy-load so the pulse animation never blocks initial page render
const HeartbeatLine = lazy(() =>
  import("@/components/video/video_scenes/HeartbeatLine").then(m => ({ default: m.HeartbeatLine }))
);

/* ─── helpers ─── */
function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}

/* ─── data ─── */
const LOOP_STEPS = [
  { icon: Dumbbell,   label: "Train"       },
  { icon: Salad,      label: "Fuel"        },
  { icon: Moon,       label: "Recover"     },
  { icon: BarChart3,  label: "Track"       },
  { icon: TrendingUp, label: "Progress"    },
];

const FEATURES = [
  {
    icon: Target,
    tag:  "Daily Missions",
    title: "KNOW WHAT TO TRAIN TODAY.",
    desc:  "Receive focused fitness actions covering training, nutrition, and recovery — no guesswork about what to do next.",
  },
  {
    icon: BarChart3,
    tag:  "Consistency Score",
    title: "SEE YOUR CONSISTENCY GROW.",
    desc:  "Track completed actions and build a score that shows how reliably you follow through on your training and recovery.",
  },
  {
    icon: Skull,
    tag:  "Boss Battles",
    title: "TEST YOURSELF UNDER PRESSURE.",
    desc:  "Take on focused seven-day challenges designed to push a specific fitness habit, training quality, or recovery behaviour.",
  },
  {
    icon: Award,
    tag:  "Performance Badges",
    title: "EARN PROOF OF PROGRESS.",
    desc:  "Unlock badges that mark real milestones — training streaks, workout counts, recovery habits, and consistency over time.",
  },
];

const OUTCOMES = [
  { icon: RefreshCw,    title: "Build a training routine you can repeat",  body: "Daily missions create momentum that compounds into real physical progress over weeks." },
  { icon: TrendingUp,   title: "Track progress without guessing",          body: "Every action lands in your Consistency Score and XP record — so you can see what's working." },
  { icon: Moon,         title: "Recover with more intention",              body: "Recovery missions make rest, sleep, and hydration part of the system, not an afterthought." },
  { icon: Shield,       title: "Stay on track on difficult days",          body: "Streak tracking and daily missions keep your fitness habit visible when motivation is low." },
  { icon: TrendingUp,   title: "Turn consistency into measurable progress", body: "XP, streaks, and levels reflect how consistently you show up — not just how hard you trained once." },
];

const COACH_CARDS = [
  { text: "Recovery is lower today. Reduce training intensity." },
  { text: "You have completed four sessions in a row. Keep the streak alive." },
  { text: "Your performance is improving. It may be time to progress the workout." },
  { text: "You missed two sessions. Your weekly mission has been adjusted." },
];

const FAQS = [
  {
    q: "Is Vital Sync a workout tracker?",
    a: "Vital Sync goes beyond workout tracking by connecting training, nutrition, recovery, habits and consistency into one progression system.",
  },
  {
    q: "Is Vital Sync suitable for beginners?",
    a: "Yes. Missions and progression adapt to your current level and focus on sustainable action over time.",
  },
  {
    q: "What is the Discipline Score?",
    a: "The Discipline Score reflects completed habits and actions over time, helping you see consistency as measurable progress.",
  },
  {
    q: "What are Boss Battles?",
    a: "Boss Battles are focused seven-day challenges designed to test and strengthen a specific fitness or lifestyle habit.",
  },
  {
    q: "Will Vital Sync include AI coaching?",
    a: "AI-supported recommendations are part of the planned product direction. Current AI Coach features are in active development.",
  },
  {
    q: "Is Vital Sync free?",
    a: "Pricing will be announced before launch.",
  },
];

const PREVIEW_CARDS = [
  { icon: Target,    label: "Daily Mission",      value: "Walk 10,000 Steps",  sub: "+75 XP · Movement", accent: "text-primary",   border: "border-primary/30",  bg: "bg-primary/10" },
  { icon: Flame,     label: "Active Streak",      value: "14",                 sub: "Days in a row",      accent: "text-orange-400", border: "border-orange-400/30", bg: "bg-orange-400/10" },
  { icon: Zap,       label: "Total XP",           value: "2,450",              sub: "Lv.5 · Disciplined", accent: "text-primary",   border: "border-primary/30",  bg: "bg-primary/10" },
  { icon: BarChart3, label: "Discipline Score",   value: "78%",                sub: "Consistency index",  accent: "text-blue-400",  border: "border-blue-400/30", bg: "bg-blue-400/10" },
  { icon: Dumbbell,  label: "Workout Logged",     value: "3 × 5 Bench Press",  sub: "Strength · Today",   accent: "text-green-400", border: "border-green-400/30", bg: "bg-green-400/10" },
  { icon: Salad,     label: "Nutrition Check-in", value: "2,180 kcal",         sub: "Meals logged · Today", accent: "text-yellow-400", border: "border-yellow-400/30", bg: "bg-yellow-400/10" },
  { icon: Moon,      label: "Recovery Score",     value: "Good",               sub: "Sleep & rest tracked", accent: "text-purple-400", border: "border-purple-400/30", bg: "bg-purple-400/10" },
  { icon: Trophy,    label: "Latest Badge",       value: "Iron Week",          sub: "7-day streak badge",  accent: "text-amber-400", border: "border-amber-400/30", bg: "bg-amber-400/10" },
];

/* ─── FAQ accordion item ─── */
function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="border border-white/[0.08] rounded-2xl overflow-hidden cursor-pointer select-none"
      onClick={() => setOpen(o => !o)}
    >
      <div className="flex items-center justify-between gap-4 px-5 py-4">
        <span className="text-sm font-bold text-white uppercase tracking-wide">{q}</span>
        <ChevronDown className={cn("w-4 h-4 text-primary shrink-0 transition-transform duration-300", open && "rotate-180")} />
      </div>
      {open && (
        <div className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed border-t border-white/[0.06] pt-3 animate-in fade-in slide-in-from-top-1 duration-200">
          {a}
        </div>
      )}
    </div>
  );
}

/* ─── main component ─── */
export function LandingPage() {
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <>
      <Helmet>
        <title>Vital Sync — Training, Nutrition, Recovery and Performance</title>
        <meta name="description" content="Vital Sync connects training, nutrition, recovery, habits, and performance in one fitness system. Track progress, build streaks, and stay in sync." />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href={`${origin}/`} />
        <meta property="og:title" content="Vital Sync — Training, Nutrition, Recovery and Consistency" />
        <meta property="og:description" content="Vital Sync brings training, nutrition, recovery and daily habits into one gamified fitness system. Complete missions, build streaks and stay in sync." />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={`${origin}/`} />
        <meta property="og:image" content={`${origin}/opengraph.jpg`} />
        <meta property="og:image:alt" content="Vital Sync — Gamified Fitness Operating System" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Vital Sync — Training, Nutrition, Recovery and Consistency" />
        <meta name="twitter:description" content="Vital Sync brings training, nutrition, recovery and daily habits into one gamified fitness system. Complete missions, build streaks and stay in sync." />
        <meta name="twitter:image" content={`${origin}/opengraph.jpg`} />
      </Helmet>

      <div className="min-h-screen bg-background text-white overflow-x-hidden">

        {/* ── STICKY NAV ── */}
        <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-b border-white/[0.06]" aria-label="Main navigation">
          <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
            <a href="#hero" className="flex items-center gap-2 shrink-0 group">
              <img
                src={`${import.meta.env.BASE_URL}logo-vs.png`}
                alt="Vital Sync"
                className="w-9 h-9 object-contain flex-shrink-0 transition-all duration-300"
                style={{ mixBlendMode: 'screen' }}
              />
              <span className="font-black text-sm uppercase tracking-widest text-white group-hover:text-white/90 transition-colors">
                VITAL <span className="text-primary">SYNC</span>
              </span>
            </a>
            <div className="hidden md:flex items-center gap-5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              <a href="#why" className="hover:text-white transition-colors">Why Vital Sync</a>
              <a href="#loop" className="hover:text-white transition-colors">How It Works</a>
              <a href="#features" className="hover:text-white transition-colors">Features</a>
              <a href="#preview" className="hover:text-white transition-colors">App Preview</a>
              <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
              <Link href="/login" className="hover:text-white transition-colors">Log In</Link>
            </div>
            <Link href="/signup">
              <Button size="sm" className="h-8 px-4 text-[11px] font-black bg-primary text-black hover:bg-primary/90 uppercase tracking-widest shrink-0 hover:shadow-[0_0_20px_rgba(0,255,0,0.3)] transition-all">
                Start Training
              </Button>
            </Link>
          </div>
        </nav>

        {/* ── HERO ── */}
        <section
          id="hero"
          className="relative min-h-screen flex flex-col items-center justify-center text-center px-6 pt-14 pb-20 overflow-hidden"
          aria-labelledby="hero-heading"
        >
          {/* ── Pulse video background (lazy, non-blocking) ── */}
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            <Suspense fallback={null}>
              <HeartbeatLine />
            </Suspense>
          </div>

          {/* Dark scrim — keeps text legible over the bright green pulse */}
          <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-background/75 via-background/55 to-background/80" aria-hidden="true" />

          {/* Subtle radial depth behind the text block */}
          <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/8 blur-[140px] rounded-full pointer-events-none" aria-hidden="true" />

          {/* Noise texture */}
          <div className="fixed inset-0 pointer-events-none opacity-[0.06] mix-blend-overlay bg-[url('https://grainy-gradients.vercel.app/noise.svg')]" aria-hidden="true" />

          <div className="relative z-10 max-w-3xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-8 duration-1000">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary/30 bg-primary/10 text-primary text-[11px] font-black tracking-widest uppercase shadow-[0_0_20px_rgba(0,255,0,0.15)]">
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              Performance, Connected.
            </div>

            <h1 id="hero-heading" className="text-5xl md:text-7xl font-black tracking-tight leading-tight uppercase">
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-primary/80 to-primary/60 drop-shadow-[0_0_30px_rgba(0,255,0,0.5)]">
                Stay In Sync.
              </span>
            </h1>

            <p className="text-2xl md:text-3xl font-black tracking-tight text-white uppercase leading-tight">
              Train. Fuel. Recover. Progress.
            </p>

            <p className="text-base md:text-lg text-muted-foreground max-w-xl mx-auto leading-relaxed">
              Bring your training, nutrition, recovery, and daily performance into one connected system.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link href="/signup">
                <Button size="lg" className="w-full sm:w-auto h-14 px-10 text-base font-black bg-primary text-black hover:bg-primary/90 hover:shadow-[0_0_40px_rgba(0,255,0,0.4)] transition-all uppercase tracking-wider rounded-xl">
                  Start Training
                </Button>
              </Link>
              <Link href="/demo">
                <Button size="lg" variant="outline" className="w-full sm:w-auto h-14 px-10 text-base font-black border-primary/40 text-primary hover:bg-primary/10 hover:border-primary/60 transition-all uppercase tracking-wider rounded-xl">
                  Try Live Demo →
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* ── WHY VITAL SYNC ── */}
        <section id="why" className="py-20 px-6 border-t border-white/[0.06]" aria-labelledby="why-heading">
          <div className="max-w-4xl mx-auto text-center space-y-10">
            <div>
              <p className="text-[10px] font-black text-primary uppercase tracking-[0.4em] mb-3">Why Vital Sync</p>
              <h2 id="why-heading" className="text-3xl md:text-5xl font-black uppercase tracking-tight text-white">
                Your Fitness Should Work Together.
              </h2>
            </div>
            <div className="max-w-2xl mx-auto space-y-3 text-muted-foreground text-base leading-relaxed text-left md:text-center">
              <p>Most fitness apps track one part of your progress.</p>
              <p>Your workouts live in one place. Your nutrition lives somewhere else. Your recovery gets ignored. Your consistency is left to motivation.</p>
              <p className="text-white font-bold">Vital Sync brings everything into one connected system.</p>
            </div>

            {/* Flow */}
            <div className="flex items-center justify-center gap-1 flex-wrap pt-2">
              {["Training", "Nutrition", "Recovery", "Consistency", "Progress"].map((label, i, arr) => (
                <div key={label} className="flex items-center gap-1">
                  <div className={cn(
                    "px-3 py-2 rounded-xl border text-[11px] font-black uppercase tracking-wider transition-all",
                    i === arr.length - 1
                      ? "bg-primary/20 border-primary/50 text-primary shadow-[0_0_12px_rgba(0,255,0,0.2)]"
                      : "bg-white/[0.04] border-white/[0.10] text-white/70 hover:border-primary/40 hover:text-white"
                  )}>
                    {label}
                  </div>
                  {i < arr.length - 1 && <ChevronRight className="w-3.5 h-3.5 text-primary/40 shrink-0" aria-hidden="true" />}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── PROBLEM ── */}
        <section className="py-20 px-6 bg-[#060606]" aria-labelledby="problem-heading">
          <div className="max-w-2xl mx-auto text-center space-y-8">
            <div>
              <p className="text-[10px] font-black text-primary/70 uppercase tracking-[0.4em] mb-3">The Real Problem</p>
              <h2 id="problem-heading" className="text-3xl md:text-4xl font-black uppercase tracking-tight text-white leading-tight">
                Your Fitness<br />Is Scattered.
              </h2>
            </div>
            <div className="space-y-2 text-muted-foreground text-base leading-relaxed">
              <p>Your workouts live in one place.</p>
              <p>Your nutrition lives somewhere else.</p>
              <p>Your recovery is mostly guessed.</p>
              <p>Your consistency is difficult to measure.</p>
              <p className="pt-2 text-white/80">Vital Sync brings the entire fitness process together.</p>
            </div>
            <div className="inline-block px-5 py-3 rounded-2xl border border-primary/30 bg-primary/10 text-primary font-black uppercase tracking-wide text-sm shadow-[0_0_20px_rgba(0,255,0,0.1)]">
              When everything works together, progress stops feeling random.
            </div>
          </div>
        </section>

        {/* ── CORE LOOP ── */}
        <section id="loop" className="py-20 px-6 border-t border-white/[0.06]" aria-labelledby="loop-heading">
          <div className="max-w-4xl mx-auto text-center space-y-8">
            <div>
              <p className="text-[10px] font-black text-primary uppercase tracking-[0.4em] mb-3">The Vital Sync System</p>
              <h2 id="loop-heading" className="text-3xl md:text-4xl font-black uppercase tracking-tight text-white">
                Every Part Of Performance,<br />Connected.
              </h2>
            </div>
            <div className="flex items-center justify-center gap-1 flex-wrap">
              {LOOP_STEPS.map((step, i) => (
                <div key={i} className="flex items-center gap-1">
                  <div className="flex flex-col items-center gap-2.5 p-4 rounded-2xl bg-card border border-card-border hover:border-primary/50 hover:shadow-[0_0_16px_rgba(0,255,0,0.08)] transition-all duration-300 min-w-[88px] group cursor-default">
                    <div className="w-10 h-10 rounded-xl bg-background border border-border flex items-center justify-center group-hover:bg-primary/10 group-hover:border-primary/40 group-hover:scale-110 transition-all duration-300">
                      <step.icon className="w-4.5 h-4.5 text-primary" aria-hidden="true" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-center leading-tight text-muted-foreground group-hover:text-white transition-colors">{step.label}</span>
                  </div>
                  {i < LOOP_STEPS.length - 1 && (
                    <ChevronRight className="w-4 h-4 text-primary/40 shrink-0 animate-pulse" style={{ animationDuration: "2s" }} aria-hidden="true" />
                  )}
                </div>
              ))}
            </div>
            <p className="text-sm text-muted-foreground font-bold uppercase tracking-widest">
              Training, fuelling, and recovery — working together, every day.
            </p>
          </div>
        </section>

        {/* ── FEATURES ── */}
        <section id="features" className="py-20 px-6 bg-[#060606]" aria-labelledby="features-heading">
          <div className="max-w-5xl mx-auto space-y-10">
            <div className="text-center">
              <p className="text-[10px] font-black text-primary uppercase tracking-[0.4em] mb-3">Features</p>
              <h2 id="features-heading" className="text-3xl md:text-4xl font-black uppercase tracking-tight text-white">
                Built Around Results.
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {FEATURES.map((f, i) => (
                <div
                  key={i}
                  className="flex flex-col p-5 rounded-2xl bg-card border border-card-border hover:border-primary/50 hover:shadow-[0_0_20px_rgba(0,255,0,0.07)] transition-all duration-300 group"
                >
                  <div className="w-11 h-11 rounded-xl bg-background border border-border flex items-center justify-center mb-4 group-hover:scale-110 group-hover:bg-primary/10 group-hover:border-primary/40 transition-all duration-300">
                    <f.icon className="w-5 h-5 text-primary" aria-hidden="true" />
                  </div>
                  <p className="text-[9px] font-black text-primary/60 uppercase tracking-[0.3em] mb-1.5">{f.tag}</p>
                  <h3 className="text-sm font-black text-white uppercase tracking-tight leading-snug mb-2">{f.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed mt-auto">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── APP PREVIEW ── */}
        <section id="preview" className="py-20 px-6 border-t border-white/[0.06]" aria-labelledby="preview-heading">
          <div className="max-w-5xl mx-auto space-y-10">
            <div className="text-center">
              <p className="text-[10px] font-black text-primary uppercase tracking-[0.4em] mb-3">Inside Vital Sync</p>
              <h2 id="preview-heading" className="text-3xl md:text-4xl font-black uppercase tracking-tight text-white">
                More Than A Tracker.
              </h2>
              <p className="text-sm text-muted-foreground mt-3 max-w-md mx-auto">
                One view of your training, habits, recovery and progress.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {PREVIEW_CARDS.map((card, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex flex-col gap-2.5 p-4 rounded-2xl bg-card border transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(0,0,0,0.4)]",
                    card.border
                  )}
                  aria-label={`${card.label}: ${card.value}`}
                >
                  <div className={cn("w-8 h-8 rounded-xl border flex items-center justify-center", card.bg, card.border)}>
                    <card.icon className={cn("w-4 h-4", card.accent)} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mb-0.5">{card.label}</p>
                    <p className={cn("text-sm font-black uppercase leading-tight", card.accent)}>{card.value}</p>
                    <p className="text-[9px] text-muted-foreground/70 mt-0.5">{card.sub}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-center text-[10px] text-muted-foreground/50 font-bold uppercase tracking-widest">
              Interface preview — live data shown in-app after sign-up
            </p>
          </div>
        </section>

        {/* ── OUTCOMES ── */}
        <section className="py-20 px-6 bg-[#060606]" aria-labelledby="outcomes-heading">
          <div className="max-w-5xl mx-auto space-y-10">
            <div className="text-center">
              <p className="text-[10px] font-black text-primary uppercase tracking-[0.4em] mb-3">What Changes</p>
              <h2 id="outcomes-heading" className="text-3xl md:text-4xl font-black uppercase tracking-tight text-white">
                Stop Starting Over.
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {OUTCOMES.map((o, i) => (
                <div
                  key={i}
                  className="flex gap-4 p-5 rounded-2xl bg-card border border-white/[0.07] hover:border-primary/40 hover:shadow-[0_0_16px_rgba(0,255,0,0.06)] transition-all duration-300 group"
                >
                  <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-primary/15 transition-all duration-300">
                    <o.icon className="w-4.5 h-4.5 text-primary" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-tight leading-snug mb-1">{o.title}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">{o.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── AI COACH TEASER ── */}
        <section className="py-20 px-6 border-t border-white/[0.06]" aria-labelledby="ai-heading">
          <div className="max-w-4xl mx-auto space-y-8">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/20 bg-white/[0.04] text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-4">
                Coming Soon
              </div>
              <p className="text-[10px] font-black text-primary uppercase tracking-[0.4em] mb-3">Vital Sync Intelligence</p>
              <h2 id="ai-heading" className="text-3xl md:text-4xl font-black uppercase tracking-tight text-white leading-tight">
                A System That Responds To You.
              </h2>
              <p className="text-sm text-muted-foreground mt-3 max-w-xl mx-auto leading-relaxed">
                Vital Sync is being built to understand your habits, performance and recovery — then help you make better decisions.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {COACH_CARDS.map((card, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 p-4 rounded-2xl bg-card border border-white/[0.07] hover:border-primary/30 transition-all duration-300"
                >
                  <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                    <Brain className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  </div>
                  <p className="text-sm text-white/70 leading-relaxed font-medium italic">"{card.text}"</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── EMOTIONAL STATEMENT ── */}
        <section className="py-24 px-6 bg-[#020202]" aria-labelledby="statement-heading">
          <div className="max-w-3xl mx-auto text-center space-y-6 animate-in fade-in duration-700">
            <h2 id="statement-heading" className="text-3xl md:text-5xl font-black uppercase tracking-tight leading-tight">
              <span className="text-white">Progress Is Not One Workout.</span>
            </h2>
            <div className="space-y-1 text-2xl md:text-3xl font-black uppercase tracking-tight text-white/70 leading-snug">
              <p>It Is What You Train.</p>
              <p>What You Fuel.</p>
              <p>How You Recover.</p>
              <p className="text-white">And Whether You Return Ready.</p>
            </div>
            <div className="pt-6 space-y-1">
              <p className="text-xl font-black uppercase tracking-widest text-white">Vital Sync.</p>
              <p className="text-2xl font-black uppercase tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-primary to-primary/60 drop-shadow-[0_0_20px_rgba(0,255,0,0.4)]">
                Stay In Sync.
              </p>
            </div>
          </div>
        </section>

        {/* ── SOCIAL PROOF PLACEHOLDERS ── */}
        <section className="py-20 px-6 border-t border-white/[0.06]" aria-labelledby="social-heading">
          <div className="max-w-5xl mx-auto space-y-10">
            <div className="text-center">
              <p className="text-[10px] font-black text-primary uppercase tracking-[0.4em] mb-3">Built For Follow-Through</p>
              <h2 id="social-heading" className="text-3xl font-black uppercase tracking-tight text-white">
                Growing Every Day.
              </h2>
            </div>

            {/* Metric placeholders */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "Missions Completed" },
                { label: "Active Streaks"      },
                { label: "Total XP Earned"     },
                { label: "Members Progressing" },
              ].map(m => (
                <div key={m.label} className="flex flex-col items-center gap-1.5 p-5 rounded-2xl bg-card border border-white/[0.07] text-center">
                  <span className="text-[10px] font-black text-primary/50 uppercase tracking-[0.3em] border border-primary/20 bg-primary/5 px-2 py-0.5 rounded-full">
                    Coming Soon
                  </span>
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-1">{m.label}</span>
                </div>
              ))}
            </div>

            {/* Testimonial placeholders — clearly marked as placeholder in code and UI */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { label: "Early Tester"  },
                { label: "Beta Member"   },
                { label: "Fitness User"  },
              ].map(t => (
                <div key={t.label} className="p-5 rounded-2xl bg-card border border-white/[0.07] space-y-3">
                  {/* PLACEHOLDER — replace with real testimonial copy before launch */}
                  <div className="flex gap-1">
                    {[1,2,3,4,5].map(s => <Star key={s} className="w-3.5 h-3.5 text-primary/40" aria-hidden="true" />)}
                  </div>
                  <p className="text-sm text-muted-foreground/40 italic leading-relaxed">
                    Testimonial placeholder — to be replaced with real user feedback.
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <div className="w-7 h-7 rounded-full bg-white/[0.06] border border-white/[0.10]" aria-hidden="true" />
                    <span className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-wider">{t.label}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── FAQ ── */}
        <section id="faq" className="py-20 px-6 bg-[#060606]" aria-labelledby="faq-heading">
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="text-center">
              <p className="text-[10px] font-black text-primary uppercase tracking-[0.4em] mb-3">FAQ</p>
              <h2 id="faq-heading" className="text-3xl font-black uppercase tracking-tight text-white">Common Questions.</h2>
            </div>
            <div className="space-y-2">
              {FAQS.map(f => <FaqItem key={f.q} q={f.q} a={f.a} />)}
            </div>
          </div>
        </section>

        {/* ── FINAL CTA ── */}
        <section className="py-24 px-6 border-t border-white/[0.06] relative overflow-hidden" aria-labelledby="cta-heading">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[300px] bg-primary/10 blur-[100px] rounded-full pointer-events-none" />
          <div className="max-w-2xl mx-auto text-center space-y-6 relative z-10">
            <h2 id="cta-heading" className="text-4xl md:text-5xl font-black uppercase tracking-tight leading-tight">
              Train. Fuel. Recover.
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-primary/60 drop-shadow-[0_0_20px_rgba(0,255,0,0.4)]">
                Track Your Progress.
              </span>
            </h2>
            <p className="text-muted-foreground text-base leading-relaxed">
              One connected system. Every part of performance, working together.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link href="/signup">
                <Button size="lg" className="w-full sm:w-auto h-14 px-10 text-base font-black bg-primary text-black hover:bg-primary/90 hover:shadow-[0_0_40px_rgba(0,255,0,0.4)] transition-all uppercase tracking-wider rounded-xl">
                  Start Training
                </Button>
              </Link>
              <a href="#why">
                <Button size="lg" variant="outline" className="w-full sm:w-auto h-14 px-10 text-base font-black border-white/20 hover:bg-white/[0.05] transition-all uppercase tracking-wider rounded-xl">
                  See How It Works
                </Button>
              </a>
            </div>
          </div>
        </section>

        {/* ── FOOTER LOCKUP ── */}
        <footer className="py-10 px-6 border-t border-white/[0.06] text-center space-y-2">
          <p className="text-xl font-black uppercase tracking-[0.3em] text-white">
            VITAL <span className="text-primary">SYNC</span>
          </p>
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Stay In Sync.</p>
        </footer>

      </div>
    </>
  );
}
