import { useState, useRef, useEffect } from "react";
import { Bot, Crown, Zap, BarChart3, FileText, Lock, ChevronRight, Send, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProStatus } from "@/hooks/use-pro-status";
import { cn } from "@/lib/utils";
import { trackAnalyticsEvent } from "@workspace/api-client-react";

type Message = { role: "user" | "coach"; content: string };

const TEASER_MESSAGES: Message[] = [
  { role: "coach", content: "VIPER ONLINE. ANALYZING YOUR LAST 7 DAYS: NUTRITION CONSISTENCY 74%, RECOVERY DEFICIT DETECTED. HERE'S YOUR OPTIMIZED PROTOCOL FOR THIS WEEK." },
  { role: "user",  content: "What's the biggest thing holding me back right now?" },
  { role: "coach", content: "YOUR SLEEP AVERAGE IS 5.8H. THIS IS SUPPRESSING TESTOSTERONE, LIMITING MUSCLE PROTEIN SYNTHESIS BY ~23%, AND COMPOUNDING YOUR RECOVERY DEBT. FIX SLEEP FIRST. EVERYTHING ELSE IS NOISE." },
  { role: "user",  content: "Give me my personalized training plan for this week." },
  { role: "coach", content: "BASED ON YOUR CURRENT RECOVERY SCORE AND 7-DAY LOAD: MON — STRENGTH UPPER. WED — HIIT 30 MIN MAX. FRI — STRENGTH LOWER. SAT — ACTIVE RECOVERY ONLY. NO JUNK VOLUME. PRECISION OVER PUNISHMENT." },
];

const PRO_CAPABILITIES = [
  { icon: Bot,      label: "Unlimited AI coaching sessions" },
  { icon: BarChart3,label: "Personalized performance analysis" },
  { icon: Zap,      label: "Custom weekly training protocols" },
  { icon: FileText, label: "Transformation reports & insights" },
];

const QUICK_PROMPTS = [
  "What's holding me back?",
  "Give me a weekly plan",
  "How's my streak looking?",
  "What should I fix first?",
];

function CoachChat() {
  const [messages, setMessages] = useState<Message[]>([
    { role: "coach", content: "VIPER ONLINE. Operative, I have your full dossier loaded. What do you need?" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/coach/brief")
      .then(r => r.json())
      .then(data => { if (data.brief) setMessages([{ role: "coach", content: data.brief }]); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function sendMessage(text?: string) {
    const content = (text ?? input).trim();
    if (!content || loading) return;

    const userMsg: Message = { role: "user", content };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const conversationHistory = nextMessages.map(m => ({
        role: m.role === "coach" ? "assistant" : "user",
        content: m.content,
      }));

      const res = await fetch("/api/coach/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content, conversationHistory }),
      });
      const data = await res.json();
      setMessages(prev => [...prev, { role: "coach", content: data.reply }]);
      void trackAnalyticsEvent("coach_message_sent", { isPro: true });
    } catch {
      setMessages(prev => [...prev, { role: "coach", content: "Signal lost. Check your connection and retry, operative." }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  return (
    <div className="flex flex-col h-[calc(100dvh-140px)] max-w-lg mx-auto">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
              <Zap className="w-7 h-7 text-primary" /> VIPER Command
            </h1>
            <p className="text-[10px] text-muted-foreground uppercase tracking-[0.15em] font-bold mt-1">
              AI Performance Commander · Online
            </p>
          </div>
          <div className="flex items-center gap-1.5 bg-primary/10 border border-primary/30 rounded-xl px-3 py-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            <span className="text-[10px] font-black text-primary uppercase tracking-wider">Live</span>
          </div>
        </div>
      </div>

      {/* Quick prompts */}
      <div className="px-4 pb-3 shrink-0">
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {QUICK_PROMPTS.map(p => (
            <button
              key={p}
              onClick={() => sendMessage(p)}
              disabled={loading}
              className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-muted-foreground border border-border rounded-lg px-3 py-1.5 hover:border-primary/50 hover:text-primary transition-colors disabled:opacity-50"
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 space-y-4 min-h-0">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={cn(
              "flex gap-3",
              msg.role === "user" ? "flex-row-reverse" : "flex-row",
            )}
          >
            <div className={cn(
              "w-8 h-8 rounded-xl shrink-0 flex items-center justify-center border",
              msg.role === "coach"
                ? "bg-primary/20 border-primary/40"
                : "bg-secondary border-border",
            )}>
              {msg.role === "coach"
                ? <Bot className="w-4 h-4 text-primary" />
                : <div className="w-3 h-3 rounded-full bg-muted-foreground" />
              }
            </div>
            <div className={cn(
              "max-w-[78%] px-3 py-2.5 rounded-xl text-xs leading-relaxed",
              msg.role === "coach"
                ? "bg-background border border-primary/20 text-white font-mono uppercase tracking-wide rounded-tl-none"
                : "bg-secondary text-white rounded-tr-none",
            )}>
              {msg.content}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center border bg-primary/20 border-primary/40">
              <Bot className="w-4 h-4 text-primary" />
            </div>
            <div className="bg-background border border-primary/20 rounded-xl rounded-tl-none px-4 py-3 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:0ms]" />
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:150ms]" />
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:300ms]" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-4 pt-3 pb-4 shrink-0">
        <div className="flex gap-2 bg-card border border-border rounded-2xl p-2">
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendMessage()}
            placeholder="Report to VIPER..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-muted-foreground outline-none px-2 py-1"
            disabled={loading}
          />
          <Button
            onClick={() => sendMessage()}
            disabled={!input.trim() || loading}
            size="sm"
            className="bg-primary hover:bg-primary/90 text-black font-black rounded-xl px-3 shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
}

function CoachPaywall() {
  const { openUpgrade } = useProStatus();

  return (
    <div className="p-4 max-w-lg mx-auto pb-28 pt-4 animate-in fade-in duration-500 space-y-5">
      <header>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
              <Zap className="w-7 h-7 text-primary" /> VIPER Command
            </h1>
            <p className="text-[10px] text-muted-foreground uppercase tracking-[0.15em] font-bold mt-1">
              AI Performance Commander
            </p>
          </div>
          <div className="flex items-center gap-1.5 bg-amber-400/10 border border-amber-400/30 rounded-xl px-3 py-1.5">
            <Crown className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[10px] font-black text-amber-400 uppercase tracking-wider">Pro</span>
          </div>
        </div>
      </header>

      <div className="bg-amber-400/8 border border-amber-400/25 rounded-2xl p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(251,191,36,0.15)]">
            <Crown className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <p className="text-sm font-black text-white uppercase tracking-wide">Unlock VIPER Command</p>
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              Your personal AI performance commander analyzes your data and gives you direct, no-excuses guidance.
            </p>
          </div>
        </div>
        <ul className="space-y-2">
          {PRO_CAPABILITIES.map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-2.5">
              <div className="w-6 h-6 rounded-lg bg-amber-400/10 flex items-center justify-center shrink-0">
                <Icon className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <span className="text-xs font-bold text-muted-foreground">{label}</span>
            </li>
          ))}
        </ul>
        <Button
          onClick={openUpgrade}
          className="w-full bg-amber-400 text-black font-black uppercase tracking-widest hover:bg-amber-300 hover:shadow-[0_0_20px_rgba(251,191,36,0.35)] transition-all"
        >
          <Crown className="w-4 h-4 mr-2" /> Unlock Pro Access
          <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>

      {/* Teaser */}
      <section>
        <div className="flex items-center gap-2 mb-3">
          <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Preview</div>
          <div className="h-px flex-1 bg-border" />
          <Lock className="w-3 h-3 text-muted-foreground" />
        </div>
        <div className="relative rounded-2xl overflow-hidden border border-border">
          <div className="p-4 space-y-4 select-none pointer-events-none blur-[5px] brightness-40">
            {TEASER_MESSAGES.map((msg, i) => (
              <div key={i} className={cn("flex gap-3 max-w-[88%]", msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto")}>
                <div className={cn("w-8 h-8 rounded-xl shrink-0 flex items-center justify-center border", msg.role === "coach" ? "bg-primary/20 border-primary/40" : "bg-secondary border-border")}>
                  {msg.role === "coach" ? <Bot className="w-4 h-4 text-primary" /> : <div className="w-3 h-3 rounded-full bg-muted-foreground" />}
                </div>
                <div className={cn("px-3 py-2.5 rounded-xl text-xs leading-relaxed", msg.role === "coach" ? "bg-background border border-primary/20 text-white font-mono uppercase" : "bg-secondary text-white rounded-tr-none")}>
                  {msg.content}
                </div>
              </div>
            ))}
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 backdrop-blur-[2px]">
            <div className="text-center space-y-3 px-6">
              <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center mx-auto shadow-[0_0_20px_rgba(251,191,36,0.15)]">
                <Lock className="w-6 h-6 text-amber-400" />
              </div>
              <div>
                <p className="text-sm font-black text-white uppercase tracking-wide">Pro Members Only</p>
                <p className="text-xs text-muted-foreground mt-1">Unlock unlimited AI coaching sessions</p>
              </div>
              <Button onClick={openUpgrade} size="sm" className="bg-amber-400 text-black font-black uppercase tracking-wider hover:bg-amber-300 transition-all">
                Unlock Access
              </Button>
            </div>
          </div>
        </div>
      </section>

      <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">What Pro Members Get</p>
        <div className="space-y-2.5">
          {[
            "Direct answers to \"what's holding me back?\"",
            "Weekly performance breakdowns based on your logged data",
            "Training adjustments when recovery score drops",
            "Nutrition protocol tweaks when alignment dips",
            "Monthly transformation report: where you started vs. now",
          ].map(item => (
            <div key={item} className="flex items-start gap-2.5">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
              <span className="text-xs text-muted-foreground leading-relaxed">{item}</span>
            </div>
          ))}
        </div>
        <Button onClick={openUpgrade} variant="outline" className="w-full border-amber-400/30 text-amber-400 hover:bg-amber-400/10 font-bold uppercase tracking-wider text-xs">
          View Pro Plans <ChevronRight className="w-3.5 h-3.5 ml-1" />
        </Button>
      </div>
    </div>
  );
}

export function CoachPage() {
  const { isPro } = useProStatus();
  return isPro ? <CoachChat /> : <CoachPaywall />;
}
