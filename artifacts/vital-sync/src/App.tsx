import { useEffect, useRef, useState } from "react";
import { Shield, Github } from "lucide-react";
import {
  ClerkProvider, SignIn, SignUp, Show, useClerk,
  useSignIn, useSignUp,
} from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Switch, Route, useLocation, Router as WouterRouter, Redirect } from "wouter";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { queryClient } from "@/lib/queryClient";
import { Layout } from "@/components/layout";
import NotFound from "@/pages/not-found";
import { LandingPage } from "@/pages/landing";
import { DashboardPage } from "@/pages/dashboard";
import { MissionsPage } from "@/pages/missions";
import { ChallengesPage } from "@/pages/challenges";
import { ChallengeDetailPage } from "@/pages/challenge-detail";
import { MealsPage } from "@/pages/meals";
import { WorkoutsPage } from "@/pages/workouts";
import { CoachPage } from "@/pages/coach";
import { ProfilePage } from "@/pages/profile";
import { BadgesPage } from "@/pages/badges";

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY");
}

// ── Social provider definitions ─────────────────────────────────────────────

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
  </svg>
);

const AppleIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
  </svg>
);

const SOCIAL_PROVIDERS = [
  { strategy: "oauth_google",  label: "Continue with Google", Icon: GoogleIcon },
  { strategy: "oauth_github",  label: "Continue with GitHub", Icon: () => <Github size={18} /> },
  { strategy: "oauth_apple",   label: "Continue with Apple",  Icon: AppleIcon },
] as const;

// ── Redirect-based social auth buttons (no popup) ────────────────────────────
// Clerk's default OAuth uses window.open (popup). Popups are blocked inside
// Replit's iframe preview sandbox, giving about:blank. authenticateWithRedirect
// does a full-page redirect instead, which works in every environment.

function SocialAuthButtons({ mode }: { mode: "sign-in" | "sign-up" }) {
  const clerk = useClerk();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const callbackBase = `${window.location.origin}${basePath}`;

  const handleAuth = async (strategy: string) => {
    setLoading(strategy);
    setError(null);

    // useSignIn()/useSignUp() return signal values that are null until an attempt is
    // in progress. The actual resource with authenticateWithRedirect lives at
    // clerk.client.signIn / clerk.client.signUp on the raw Clerk JS instance.
    const c = clerk as any;
    const rawSignIn  = c.client?.signIn  ?? c.clerkjs?.client?.signIn;
    const rawSignUp  = c.client?.signUp  ?? c.clerkjs?.client?.signUp;

    // Temporarily override ALL navigate paths so Clerk opens the OAuth URL in a
    // new tab instead of navigating this iframe (which external providers block).
    const savedNavigate    = c.navigate;
    const savedCjsNavigate = c.clerkjs?.navigate;
    const savedUnstable    = c.clerkjs?.__unstable__navigate;

    const openInNewTab = (url: string) => {
      if (url) window.open(url, "_blank", "noopener,noreferrer");
    };

    c.navigate = openInNewTab;
    if (c.clerkjs) {
      c.clerkjs.navigate             = openInNewTab;
      c.clerkjs.__unstable__navigate = openInNewTab;
    }

    try {
      // Clerk handles new-vs-existing users automatically in the OAuth flow, so
      // we can always use signIn.authenticateWithRedirect regardless of mode.
      const resource = rawSignIn ?? rawSignUp;
      console.log("[VitalSync] clerk.client.signIn:", rawSignIn, "typeof authenticateWithRedirect:", typeof rawSignIn?.authenticateWithRedirect);
      if (!resource?.authenticateWithRedirect) {
        throw new Error("Clerk is not ready yet. Please try again.");
      }
      await resource.authenticateWithRedirect({
        strategy,
        redirectUrl: `${callbackBase}/login/sso-callback`,
        redirectUrlComplete: `${callbackBase}/dashboard`,
      });
      // OAuth tab opened — reset loading so the button is usable again
      setLoading(null);
    } catch (e: any) {
      setError(e?.errors?.[0]?.message ?? e?.message ?? "Authentication failed. Please try again.");
      setLoading(null);
    } finally {
      c.navigate = savedNavigate;
      if (c.clerkjs) {
        c.clerkjs.navigate             = savedCjsNavigate;
        c.clerkjs.__unstable__navigate = savedUnstable;
      }
    }
  };

  return (
    <div className="w-full max-w-[440px] space-y-2.5 px-2">
      {error && (
        <p className="text-red-400 text-xs text-center px-2">{error}</p>
      )}
      {SOCIAL_PROVIDERS.map(({ strategy, label, Icon }) => (
        <button
          key={strategy}
          type="button"
          onClick={() => handleAuth(strategy)}
          disabled={!!loading}
          className="w-full h-11 flex items-center justify-center gap-3 rounded-xl bg-[#0e0e17] border border-[#22222e] hover:border-[#00e640]/40 hover:bg-[#00e640]/5 text-white font-semibold text-sm transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Icon />
          {loading === strategy ? "Redirecting…" : label}
        </button>
      ))}

      <div className="relative py-1.5">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-[#22222e]" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-3 text-[#9c9ca8] font-semibold tracking-wider">
            or continue with email
          </span>
        </div>
      </div>
    </div>
  );
}

// ── Clerk appearance (social buttons hidden — handled by SocialAuthButtons) ──

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "#00e640",
    colorForeground: "#fafafa",
    colorMutedForeground: "#9c9ca8",
    colorDanger: "#ff0000",
    colorBackground: "#0a0a12",
    colorInput: "#1a1a26",
    colorInputForeground: "#fafafa",
    colorNeutral: "#22222e",
    fontFamily: "'Outfit', sans-serif",
    borderRadius: "0.5rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-[#0e0e17] rounded-3xl w-[440px] max-w-full overflow-hidden border border-[#00e640]/20 shadow-[0_0_30px_rgba(0,230,64,0.08)]",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    // Hide Clerk's native social buttons — SocialAuthButtons handles them
    socialButtonsRoot: "hidden",
    dividerRow: "hidden",
    headerTitle: "text-white font-black uppercase tracking-tight",
    headerSubtitle: "text-[#9c9ca8]",
    formFieldLabel: "text-[#9c9ca8] uppercase text-xs font-bold tracking-wider",
    footerActionLink: "text-[#00e640] font-bold hover:text-[#00e640]/80",
    footerActionText: "text-[#9c9ca8]",
    dividerText: "text-[#9c9ca8]",
    identityPreviewEditButton: "text-[#00e640]",
    formFieldSuccessText: "text-[#00e640]",
    alertText: "text-white",
    logoBox: "flex justify-center",
    logoImage: "w-12 h-12",
    formButtonPrimary: "bg-[#00e640] text-black font-bold uppercase tracking-widest hover:bg-[#00e640]/90 hover:shadow-[0_0_20px_rgba(0,230,64,0.3)] transition-all",
    formFieldInput: "bg-[#1a1a26] border-[#22222e] text-white focus:border-[#00e640] focus:ring-[#00e640]/20",
    footerAction: "bg-transparent",
    alert: "bg-[#1a1a26] border-[#22222e]",
    otpCodeFieldInput: "bg-[#1a1a26] border-[#22222e] text-white",
    formFieldRow: "",
    main: "",
  },
};

// ── Auth page shells ──────────────────────────────────────────────────────────

function AuthLogo() {
  return (
    <div className="flex flex-col items-center gap-2 mb-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-card border border-primary/30 shadow-[0_0_20px_rgba(0,255,0,0.2)] flex items-center justify-center">
          <Shield className="w-5 h-5 text-primary" />
        </div>
        <span className="text-2xl font-black uppercase tracking-widest text-white">
          Vital <span className="text-primary">Sync</span>
        </span>
      </div>
    </div>
  );
}

function SignInPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-8 relative">
      <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 blur-[100px] rounded-full pointer-events-none" />
      <div className="w-full max-w-[440px] flex flex-col items-center gap-3 z-10">
        <AuthLogo />
        <SocialAuthButtons mode="sign-in" />
        <SignIn
          routing="path"
          path={`${basePath}/login`}
          signUpUrl={`${basePath}/signup`}
          fallbackRedirectUrl={`${basePath}/dashboard`}
        />
      </div>
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-8 relative">
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-primary/10 blur-[100px] rounded-full pointer-events-none" />
      <div className="w-full max-w-[440px] flex flex-col items-center gap-3 z-10">
        <AuthLogo />
        <SocialAuthButtons mode="sign-up" />
        <SignUp
          routing="path"
          path={`${basePath}/signup`}
          signInUrl={`${basePath}/login`}
          fallbackRedirectUrl={`${basePath}/dashboard`}
        />
      </div>
    </div>
  );
}

// ── Cache invalidator ─────────────────────────────────────────────────────────

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

// ── Route guards ──────────────────────────────────────────────────────────────

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in"><Redirect to="/dashboard" /></Show>
      <Show when="signed-out"><LandingPage /></Show>
    </>
  );
}

function ProtectedPage({ component: Component }: { component: React.ComponentType }) {
  return (
    <>
      <Show when="signed-in">
        <Layout><Component /></Layout>
      </Show>
      <Show when="signed-out"><Redirect to="/login" /></Show>
    </>
  );
}

// ── Router ────────────────────────────────────────────────────────────────────

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomeRedirect} />
      <Route path="/login/*?" component={SignInPage} />
      <Route path="/signup/*?" component={SignUpPage} />
      <Route path="/dashboard">{() => <ProtectedPage component={DashboardPage} />}</Route>
      <Route path="/missions">{() => <ProtectedPage component={MissionsPage} />}</Route>
      <Route path="/challenges/:id">{() => <ProtectedPage component={ChallengeDetailPage} />}</Route>
      <Route path="/challenges">{() => <ProtectedPage component={ChallengesPage} />}</Route>
      <Route path="/meals">{() => <ProtectedPage component={MealsPage} />}</Route>
      <Route path="/workouts">{() => <ProtectedPage component={WorkoutsPage} />}</Route>
      <Route path="/coach">{() => <ProtectedPage component={CoachPage} />}</Route>
      <Route path="/profile">{() => <ProtectedPage component={ProfilePage} />}</Route>
      <Route path="/badges">{() => <ProtectedPage component={BadgesPage} />}</Route>
      <Route component={NotFound} />
    </Switch>
  );
}

// ── ClerkProvider ─────────────────────────────────────────────────────────────

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/login`}
      signUpUrl={`${basePath}/signup`}
      localization={{
        signIn: { start: { title: "Access Terminal", subtitle: "Enter credentials to resume your mission." } },
        signUp: { start: { title: "Initialization", subtitle: "Register to begin your training protocol." } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <Router />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

// ── App ───────────────────────────────────────────────────────────────────────

function App() {
  return (
    <HelmetProvider>
      <WouterRouter base={basePath}>
        <ClerkProviderWithRoutes />
      </WouterRouter>
    </HelmetProvider>
  );
}

export default App;
