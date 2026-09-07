import { useEffect, useState } from "react";
import { X, Crown, Check, Zap, BarChart3, FileText, Bot, Star, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProStatus } from "@/hooks/use-pro-status";
import { cn } from "@/lib/utils";
import { trackAnalyticsEvent } from "@workspace/api-client-react";

const PRO_FEATURES = [
  { icon: Bot, title: "VIPER AI Command", desc: "Unlimited sessions with your personal AI performance commander" },
  { icon: BarChart3, title: "Advanced Insights", desc: "Deep analytics on training patterns, nutrition, and recovery" },
  { icon: Zap, title: "Personalized Protocol", desc: "Custom weekly training and nutrition plans built around your data" },
  { icon: FileText, title: "Transformation Reports", desc: "Weekly and monthly evolution reports showing your before → after" },
  { icon: Star, title: "Priority Sync", desc: "Early access to new features before public release" },
];

type BillingInterval = "monthly" | "annual";

interface Price {
  id: string;
  unitAmount: number;
  currency: string;
  recurring: { interval: string } | null;
}

interface Product {
  id: string;
  name: string;
  prices: Price[];
}

async function fetchProducts(): Promise<Product[]> {
  const res = await fetch("/api/stripe/products");
  if (!res.ok) return [];
  const data = await res.json();
  return data.products ?? [];
}

async function startCheckout(priceId: string): Promise<string | null> {
  const res = await fetch("/api/stripe/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ priceId }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.url ?? null;
}

export function ProUpgradeModal() {
  const { isUpgradeOpen, closeUpgrade } = useProStatus();
  const [billing, setBilling] = useState<BillingInterval>("annual");
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [productsLoaded, setProductsLoaded] = useState(false);

  useEffect(() => {
    if (isUpgradeOpen) {
      void trackAnalyticsEvent("paywall_viewed", { surface: "upgrade_modal" });
    }
  }, [isUpgradeOpen]);

  const handleOpen = async () => {
    if (!productsLoaded && !loadingProducts) {
      setLoadingProducts(true);
      try {
        const p = await fetchProducts();
        setProducts(p);
        setProductsLoaded(true);
      } catch {
        setError("Failed to load pricing. Please try again.");
      } finally {
        setLoadingProducts(false);
      }
    }
  };

  if (!isUpgradeOpen) return null;

  if (!productsLoaded && !loadingProducts) {
    handleOpen();
  }

  const proProduct = products.find(p => p.name.toLowerCase().includes("vital sync pro") || p.name.toLowerCase().includes("pro"));
  const monthlyPrice = proProduct?.prices.find(p => p.recurring?.interval === "month");
  const annualPrice = proProduct?.prices.find(p => p.recurring?.interval === "year");

  const selectedPrice = billing === "annual" ? annualPrice : monthlyPrice;

  const displayMonthly = billing === "annual" && annualPrice
    ? (annualPrice.unitAmount / 100 / 12).toFixed(2)
    : monthlyPrice
      ? (monthlyPrice.unitAmount / 100).toFixed(2)
      : null;

  const handleCheckout = async () => {
    if (!selectedPrice) return;
    setCheckoutLoading(true);
    setError(null);
    try {
      const url = await startCheckout(selectedPrice.id);
      if (url) {
        void trackAnalyticsEvent("checkout_started", { planInterval: billing });
        window.location.href = url;
      } else {
        setError("Failed to start checkout. Please try again.");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setCheckoutLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center"
      onClick={(e) => { if (e.target === e.currentTarget) closeUpgrade(); }}
    >
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200" />

      <div className="relative w-full max-w-md mx-auto bg-[#080808] border border-amber-400/20 rounded-t-3xl sm:rounded-3xl shadow-[0_0_60px_rgba(251,191,36,0.12)] overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300 max-h-[92dvh] overflow-y-auto">
        <div className="absolute top-0 left-0 right-0 h-40 bg-gradient-to-b from-amber-400/8 to-transparent pointer-events-none" />

        <button
          onClick={closeUpgrade}
          className="absolute top-4 right-4 z-10 w-8 h-8 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-6 pt-8 pb-6 space-y-6">
          {/* Brand */}
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(251,191,36,0.2)]">
              <Crown className="w-7 h-7 text-amber-400" />
            </div>
            <div>
              <h2 className="text-2xl font-black uppercase tracking-tight text-white">
                Vital Sync <span className="text-amber-400">Pro</span>
              </h2>
              <p className="text-muted-foreground text-sm mt-1">Unlock your full potential. No limits.</p>
            </div>
          </div>

          {/* Feature list */}
          <ul className="space-y-3">
            {PRO_FEATURES.map(({ icon: Icon, title, desc }) => (
              <li key={title} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4 text-amber-400" />
                </div>
                <div className="flex-1">
                  <div className="text-sm font-black text-white uppercase tracking-wide">{title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{desc}</div>
                </div>
                <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              </li>
            ))}
          </ul>

          {/* Billing toggle */}
          <div className="bg-white/[0.03] border border-white/8 rounded-2xl p-1 flex gap-1">
            {(["monthly", "annual"] as BillingInterval[]).map((plan) => (
              <button
                key={plan}
                onClick={() => setBilling(plan)}
                className={cn(
                  "flex-1 rounded-xl py-2.5 text-xs font-black uppercase tracking-wider transition-all",
                  billing === plan
                    ? "bg-amber-400 text-black shadow-[0_0_12px_rgba(251,191,36,0.3)]"
                    : "text-muted-foreground hover:text-white",
                )}
              >
                {plan === "annual" ? (
                  <span className="flex items-center justify-center gap-1.5">
                    Annual <span className="bg-primary/80 text-black px-1.5 py-0.5 rounded text-[8px] font-black">SAVE 42%</span>
                  </span>
                ) : "Monthly"}
              </button>
            ))}
          </div>

          {/* Price */}
          {loadingProducts ? (
            <div className="flex justify-center py-4">
              <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
            </div>
          ) : displayMonthly ? (
            <div className="text-center">
              <div className="flex items-baseline justify-center gap-1">
                <span className="text-4xl font-black text-white">${displayMonthly}</span>
                <span className="text-muted-foreground font-bold">/month</span>
              </div>
              {billing === "annual" && annualPrice && (
                <p className="text-xs text-muted-foreground mt-1">
                  Billed as <span className="text-white font-bold">${(annualPrice.unitAmount / 100).toFixed(2)}/year</span> · Cancel anytime
                </p>
              )}
              {billing === "monthly" && (
                <p className="text-xs text-muted-foreground mt-1">Cancel anytime</p>
              )}
            </div>
          ) : (
            <div className="text-center">
              <div className="flex items-baseline justify-center gap-1">
                <span className="text-4xl font-black text-white">{billing === "annual" ? "$5.83" : "$9.99"}</span>
                <span className="text-muted-foreground font-bold">/month</span>
              </div>
              {billing === "annual" && (
                <p className="text-xs text-muted-foreground mt-1">Billed as <span className="text-white font-bold">$69.99/year</span> · Cancel anytime</p>
              )}
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-xs text-red-400 text-center">
              {error}
            </div>
          )}

          {/* CTA */}
          <Button
            onClick={handleCheckout}
            disabled={checkoutLoading || loadingProducts || !selectedPrice}
            className="w-full h-13 bg-amber-400 text-black font-black uppercase tracking-widest hover:bg-amber-300 hover:shadow-[0_0_25px_rgba(251,191,36,0.4)] transition-all text-sm py-3.5 disabled:opacity-60"
          >
            {checkoutLoading ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Redirecting...</>
            ) : (
              <><Crown className="w-4 h-4 mr-2" /> Upgrade to Pro</>
            )}
          </Button>

          <p className="text-center text-[10px] text-muted-foreground/60 leading-relaxed">
            Secure checkout powered by Stripe. Cancel anytime from your billing portal.
          </p>
        </div>
      </div>
    </div>
  );
}
