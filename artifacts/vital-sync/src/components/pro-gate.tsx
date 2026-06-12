import { ReactNode } from "react";
import { Lock, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProStatus } from "@/hooks/use-pro-status";
import { cn } from "@/lib/utils";

interface ProGateProps {
  children: ReactNode;
  feature: string;
  description?: string;
  compact?: boolean;
  className?: string;
}

export function ProGate({ children, feature, description, compact = false, className }: ProGateProps) {
  const { isPro, openUpgrade } = useProStatus();

  if (isPro) return <>{children}</>;

  return (
    <div className={cn("relative rounded-2xl overflow-hidden", className)}>
      {/* Blurred preview */}
      <div className="pointer-events-none select-none blur-[3px] brightness-50 saturate-50">
        {children}
      </div>

      {/* Lock overlay */}
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 backdrop-blur-[2px] p-6">
        <div className={cn(
          "flex flex-col items-center text-center",
          compact ? "gap-2" : "gap-3"
        )}>
          <div className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center shadow-[0_0_20px_rgba(251,191,36,0.2)]">
            <Crown className="w-5 h-5 text-amber-400" />
          </div>

          <div>
            <div className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-400 mb-0.5">Pro Feature</div>
            <p className={cn("font-black text-white uppercase tracking-tight", compact ? "text-sm" : "text-base")}>{feature}</p>
            {description && !compact && (
              <p className="text-xs text-muted-foreground mt-1 max-w-[200px]">{description}</p>
            )}
          </div>

          <Button
            onClick={openUpgrade}
            size={compact ? "sm" : "default"}
            className="bg-amber-400 text-black font-black uppercase tracking-wider hover:bg-amber-300 hover:shadow-[0_0_15px_rgba(251,191,36,0.4)] transition-all"
          >
            <Lock className="w-3.5 h-3.5 mr-1.5" /> Unlock Pro
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ProBadge({ className }: { className?: string }) {
  return (
    <span className={cn(
      "inline-flex items-center gap-0.5 text-[8px] font-black uppercase tracking-wider bg-amber-400/15 text-amber-400 border border-amber-400/30 px-1.5 py-0.5 rounded-md",
      className
    )}>
      <Crown className="w-2.5 h-2.5" /> Pro
    </span>
  );
}
