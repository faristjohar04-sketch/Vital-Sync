import { useEffect, useRef } from "react";
import { Shield } from "lucide-react";
import {
  ClerkProvider, SignIn, SignUp, Show, useClerk,
} from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Switch, Route, useLocation, Router as WouterRouter, Redirect, Link } from "wouter";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useGetOnboarding, getGetOnboardingQueryKey } from "@workspace/api-client-react";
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
import { RecoveryPage } from "@/pages/recovery";
import { SquadPage } from "@/pages/squad";
import { EvidencePage } from "@/pages/evidence";
import { CheckoutSuccessPage } from "@/pages/checkout-success";
import { DemoPage } from "@/pages/demo";
import VideoPage from "@/components/video/VideoPage";
import { OnboardingPage } from "@/pages/onboarding";
import { ActionRewardProvider } from "@/hooks/use-action-reward";
import { ActionRewardSheet } from "@/components/action-reward-sheet";
import { ProStatusProvider } from "@/hooks/use-pro-status";
import { ProUpgradeModal } from "@/components/pro-upgrade-modal";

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

// ── Clerk appearance ──────────────────────────────────────────────────────────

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
    socialButtonsBlockButton: "bg-[#1a1a26] border border-[#22222e] text-white font-bold uppercase tracking-wider hover:bg-[#22222e] hover:border-[#00e640]/40 transition-all",
    socialButtonsBlockButtonText: "text-white font-bold",
    dividerLine: "bg-[#22222e]",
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
        <SignIn
          routing="path"
          path={`${basePath}/login`}
          signUpUrl={`${basePath}/signup`}
          fallbackRedirectUrl={`${basePath}/dashboard`}
        />
        <div className="text-center">
          <span className="text-[11px] text-muted-foreground uppercase tracking-widest font-bold">
            Just browsing?{" "}
          </span>
          <Link href="/demo" className="text-[11px] text-primary uppercase tracking-widest font-black hover:underline">
            Try the live demo →
          </Link>
        </div>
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

/** Plain auth guard — used for the /onboarding route itself (no onboarding check). */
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

/** Auth guard + onboarding gate — used for every protected page except /onboarding. */
function OnboardingGate({ children }: { children: React.ReactNode }) {
  const { data: onboarding, isLoading } = useGetOnboarding();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-7 h-7 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (onboarding && !onboarding.completed) {
    return <Redirect to="/onboarding" />;
  }

  return <>{children}</>;
}

function GatedPage({ component: Component }: { component: React.ComponentType }) {
  return (
    <>
      <Show when="signed-in">
        <OnboardingGate>
          <Layout><Component /></Layout>
        </OnboardingGate>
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
      <Route path="/video" component={VideoPage} />
      <Route path="/login/*?" component={SignInPage} />
      <Route path="/signup/*?" component={SignUpPage} />
      <Route path="/onboarding">{() => <ProtectedPage component={OnboardingPage} />}</Route>
      <Route path="/dashboard">{() => <GatedPage component={DashboardPage} />}</Route>
      <Route path="/missions">{() => <GatedPage component={MissionsPage} />}</Route>
      <Route path="/challenges/:id">{() => <GatedPage component={ChallengeDetailPage} />}</Route>
      <Route path="/challenges">{() => <GatedPage component={ChallengesPage} />}</Route>
      <Route path="/meals">{() => <GatedPage component={MealsPage} />}</Route>
      <Route path="/workouts">{() => <GatedPage component={WorkoutsPage} />}</Route>
      <Route path="/coach">{() => <GatedPage component={CoachPage} />}</Route>
      <Route path="/profile">{() => <GatedPage component={ProfilePage} />}</Route>
      <Route path="/badges">{() => <GatedPage component={BadgesPage} />}</Route>
      <Route path="/recovery">{() => <GatedPage component={RecoveryPage} />}</Route>
      <Route path="/squad">{() => <GatedPage component={SquadPage} />}</Route>
      <Route path="/evidence">{() => <GatedPage component={EvidencePage} />}</Route>
      <Route path="/demo">{() => <DemoPage />}</Route>
      <Route path="/checkout/success">{() => <CheckoutSuccessPage />}</Route>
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
        <ProStatusProvider>
          <ActionRewardProvider>
            <TooltipProvider>
              <Router />
              <ActionRewardSheet />
              <ProUpgradeModal />
              <Toaster />
            </TooltipProvider>
          </ActionRewardProvider>
        </ProStatusProvider>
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
