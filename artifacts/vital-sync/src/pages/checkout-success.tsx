import { useEffect } from "react";
import { Crown, CheckCircle2, Zap, BarChart3, FileText, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { trackAnalyticsEvent } from "@workspace/api-client-react";

export function CheckoutSuccessPage() {
  const queryClient = useQueryClient();

  useEffect(() => {
    queryClient.invalidateQueries({ queryKey: ["stripe-subscription"] });
    void trackAnalyticsEvent("checkout_completed");
    void trackAnalyticsEvent("subscription_active");
  }, [queryClient]);

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center p-6 bg-background">
      <div className="w-full max-w-md text-center space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        {/* Glow icon */}
        <div className="relative mx-auto w-20 h-20">
          <div className="absolute inset-0 rounded-3xl bg-amber-400/20 blur-xl" />
          <div className="relative w-20 h-20 rounded-3xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center shadow-[0_0_40px_rgba(251,191,36,0.25)]">
            <Crown className="w-10 h-10 text-amber-400" />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-center gap-2 mb-2">
            <CheckCircle2 className="w-5 h-5 text-primary" />
            <span className="text-xs font-black uppercase tracking-widest text-primary">Payment Confirmed</span>
          </div>
          <h1 className="text-3xl font-black uppercase tracking-tight text-white">
            Welcome to <span className="text-amber-400">Pro</span>
          </h1>
          <p className="text-muted-foreground mt-2 leading-relaxed">
            Your account has been upgraded. All Pro features are now unlocked.
          </p>
        </div>

        {/* Unlocked features list */}
        <div className="bg-card border border-amber-400/20 rounded-2xl p-5 text-left space-y-3">
          <p className="text-[10px] font-black uppercase tracking-widest text-amber-400 mb-1">Now Unlocked</p>
          {[
            { icon: Bot, label: "VIPER AI Command" },
            { icon: BarChart3, label: "Advanced Insights" },
            { icon: Zap, label: "Personalized Protocols" },
            { icon: FileText, label: "Transformation Reports" },
          ].map(({ icon: Icon, label }) => (
            <div key={label} className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-lg bg-amber-400/10 flex items-center justify-center shrink-0">
                <Icon className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <span className="text-sm font-bold text-white">{label}</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-primary ml-auto" />
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3">
          <Link href="/coach">
            <Button className="w-full bg-amber-400 text-black font-black uppercase tracking-widest hover:bg-amber-300 hover:shadow-[0_0_20px_rgba(251,191,36,0.35)] transition-all">
              <Bot className="w-4 h-4 mr-2" /> Open VIPER Command
            </Button>
          </Link>
          <Link href="/dashboard">
            <Button variant="outline" className="w-full border-border text-muted-foreground hover:text-white font-bold uppercase tracking-wider text-sm">
              Back to Dashboard
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
