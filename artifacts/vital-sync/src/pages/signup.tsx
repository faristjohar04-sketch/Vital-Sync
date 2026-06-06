import { useState } from "react";
import { useLocation, Link } from "wouter";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Shield, Zap } from "lucide-react";

export function SignupPage() {
  const [, setLocation] = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSignup = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem("vital_sync_auth", "true");
    setLocation("/dashboard");
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <>
      <Helmet>
        <title>Sign Up for Vital Sync | Begin Your Training Protocol</title>
        <meta name="description" content="Create your Vital Sync account and start building elite habits today. Complete daily missions, earn XP, and rank up to Champion." />
        <meta name="robots" content="noindex, follow" />
        <link rel="canonical" href={`${origin}/signup`} />
        <meta property="og:title" content="Sign Up for Vital Sync" />
        <meta property="og:description" content="Create your Vital Sync account and start building elite habits today. Complete daily missions, earn XP, and rank up to Champion." />
        <meta property="og:url" content={`${origin}/signup`} />
        <meta name="twitter:title" content="Sign Up for Vital Sync" />
        <meta name="twitter:description" content="Create your Vital Sync account and start building elite habits today. Complete daily missions, earn XP, and rank up to Champion." />
      </Helmet>
      <div className="min-h-screen flex items-center justify-center p-4 bg-background relative">
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-primary/10 blur-[100px] rounded-full pointer-events-none" />
      
      <div className="w-full max-w-md space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 z-10">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-card border border-primary/30 shadow-[0_0_20px_rgba(0,255,0,0.15)] mb-4">
            <Zap className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-3xl font-black uppercase tracking-tight">Initialization</h1>
          <p className="text-muted-foreground">Register to begin your training protocol.</p>
        </div>

        <form onSubmit={handleSignup} className="space-y-6 bg-card p-8 rounded-3xl border border-card-border shadow-xl">
          <div className="space-y-2">
            <Label htmlFor="name" className="uppercase text-xs font-bold tracking-wider text-muted-foreground">Callsign / Name</Label>
            <Input 
              id="name" 
              type="text" 
              placeholder="e.g. Spartan" 
              value={name}
              onChange={e => setName(e.target.value)}
              required
              className="h-12 bg-background border-border focus:border-primary focus:ring-primary/20 text-lg rounded-xl"
            />
          </div>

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
            Begin Training
          </Button>
          
          <div className="text-center text-sm text-muted-foreground">
            Already active? <Link href="/login" className="text-primary hover:underline font-bold uppercase tracking-wider">Access Terminal</Link>
          </div>
        </form>
      </div>
    </div>
    </>
  );
}
