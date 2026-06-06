import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Layout } from "@/components/layout";
import { LandingPage } from "@/pages/landing";
import { LoginPage } from "@/pages/login";
import { SignupPage } from "@/pages/signup";
import { DashboardPage } from "@/pages/dashboard";
import { MissionsPage } from "@/pages/missions";
import { ChallengesPage } from "@/pages/challenges";
import { ChallengeDetailPage } from "@/pages/challenge-detail";
import { MealsPage } from "@/pages/meals";
import { WorkoutsPage } from "@/pages/workouts";
import { CoachPage } from "@/pages/coach";
import { ProfilePage } from "@/pages/profile";
import { BadgesPage } from "@/pages/badges";

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={LandingPage} />
        <Route path="/login" component={LoginPage} />
        <Route path="/signup" component={SignupPage} />
        <Route path="/dashboard" component={DashboardPage} />
        <Route path="/missions" component={MissionsPage} />
        <Route path="/challenges" component={ChallengesPage} />
        <Route path="/challenges/:id" component={ChallengeDetailPage} />
        <Route path="/meals" component={MealsPage} />
        <Route path="/workouts" component={WorkoutsPage} />
        <Route path="/coach" component={CoachPage} />
        <Route path="/profile" component={ProfilePage} />
        <Route path="/badges" component={BadgesPage} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </HelmetProvider>
  );
}

export default App;
