import { Shield } from "lucide-react";
import { Helmet } from "react-helmet-async";

export function SignupPage() {
  return (
    <>
      <Helmet>
        <title>Sign Up for Vital Sync | Begin Your Training Protocol</title>
        <meta name="description" content="Create your Vital Sync account and start building elite habits today. Complete daily missions, earn XP, and rank up to Champion." />
        <meta name="robots" content="noindex, follow" />
      </Helmet>
      <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 relative">
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-primary/10 blur-[100px] rounded-full pointer-events-none" />
        <div className="flex flex-col items-center gap-2 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-card border border-primary/30 shadow-[0_0_20px_rgba(0,255,0,0.2)] flex items-center justify-center">
              <Shield className="w-5 h-5 text-primary" />
            </div>
            <span className="text-2xl font-black uppercase tracking-widest text-white">
              Vital <span className="text-primary">Sync</span>
            </span>
          </div>
        </div>
        <div className="w-[440px] max-w-full rounded-3xl bg-[#0e0e17] border border-primary/20 shadow-[0_0_30px_rgba(0,230,64,0.08)] p-8 flex flex-col items-center gap-4">
          <h1 className="text-white font-black uppercase tracking-tight text-xl">Initialization</h1>
          <p className="text-[#9c9ca8] text-sm text-center">Register to begin your training protocol.</p>
        </div>
      </div>
    </>
  );
}
