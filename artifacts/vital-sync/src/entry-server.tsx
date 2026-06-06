import { renderToString } from "react-dom/server";
import { HelmetProvider } from "react-helmet-async";
import { Router as WouterRouter } from "wouter";
import { LandingPage } from "./pages/landing";
import { LoginPage } from "./pages/login";
import { SignupPage } from "./pages/signup";

const ROUTES: Record<string, React.ComponentType> = {
  "/": LandingPage,
  "/login": LoginPage,
  "/signup": SignupPage,
};

export function render(url: string) {
  const PageComponent = ROUTES[url];
  if (!PageComponent) {
    throw new Error(`No prerender route registered for: ${url}`);
  }

  const helmetContext: Record<string, unknown> = {};

  const staticHook = () => [url, () => {}] as [string, (to: string) => void];

  const html = renderToString(
    <HelmetProvider context={helmetContext}>
      <WouterRouter hook={staticHook}>
        <PageComponent />
      </WouterRouter>
    </HelmetProvider>
  );

  const { helmet } = helmetContext as { helmet: Record<string, { toString(): string }> };
  return { html, helmet };
}
