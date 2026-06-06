import { useState } from "react";
import { useLocation, Link } from "wouter";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Shield } from "lucide-react";

export function LoginPage() {
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem("vital_sync_auth", "true");
    setLocation("/dashboard");
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <>
      <Helmet>
        <title>Log In to Vital Sync | Access Your Mission Terminal</title>
        <meta name="description" content="Log in to Vital Sync to resume your missions, track your discipline score, and continue your journey to Champion." />
        <meta name="robots" content="noindex, follow" />
        <link rel="canonical" href={`${origin}/login`} />
        <meta property="og:title" content="Log In to Vital Sync" />
        <meta property="og:description" content="Log in to Vital Sync to resume your missions, track your discipline score, and continue your journey to Champion." />
        <meta property="og:url" content={`${origin}/login`} />
        <meta name="twitter:title" content="Log In to Vital Sync" />
        <meta name="twitter:description" content="Log in to Vital Sync to resume your missions, track your discipline score, and continue your journey to Champion." />
      </Helmet>
      <div className="min-h-screen flex items-center justify-center p-4 bg-background relative">
      <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 blur-[100px] rounded-full pointer-events-none" />
      
      <div className="w-full max-w-md space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 z-10">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-card border border-primary/30 shadow-[0_0_20px_rgba(0,255,0,0.15)] mb-4">
            <Shield className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-3xl font-black uppercase tracking-tight">Access Terminal</h1>
          <p className="text-muted-foreground">Enter credentials to resume your mission.</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6 bg-card p-8 rounded-3xl border border-card-border shadow-xl">
          <div className="space-y-2">
            <Label htmlFor="email" className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Email</Label>
            <Input 
              id="email" 
              type="email" 
              placeholder="operative@vitalsync.com" 
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              className="h-12 bg-background border-border focus:border-primary focus:ring-primary/20 text-lg rounded-xl"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="password" className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Password</Label>
            <Input 
              id="password" 
              type="password" 
              placeholder="••••••••" 
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              className="h-12 bg-background border-border focus:border-primary focus:ring-primary/20 text-lg rounded-xl"
            />
          </div>

          <Button type="submit" className="w-full h-14 text-lg font-bold bg-primary text-black hover:bg-primary/90 hover:shadow-[0_0_20px_rgba(0,255,0,0.3)] transition-all uppercase tracking-widest rounded-xl">
            Authorize
          </Button>
          
          <div className="text-center text-sm text-muted-foreground">
            New operative? <Link href="/signup" className="text-primary hover:underline font-bold uppercase tracking-wider">Initialize</Link>
          </div>
        </form>
      </div>
    </div>
    </>
  );
}
