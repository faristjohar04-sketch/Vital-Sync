import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const artifactDir = resolve(__dirname, "..");

globalThis.window = {
  location: { origin: "" },
};
globalThis.document = {
  createElement: () => ({}),
};

const { render } = await import("../dist/server/entry-server.js");

const template = readFileSync(
  resolve(artifactDir, "dist/public/index.html"),
  "utf-8"
);

const SITE_URL = "https://vital-sync.replit.app";

const STRUCTURED_DATA = {
  "/": JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        "url": `${SITE_URL}/`,
        "name": "Vital Sync",
        "description": "Vital Sync turns your daily habits into an elite performance system. Complete missions, earn XP, build streaks, and rank up from Civilian to Champion.",
        "publisher": { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        "name": "Vital Sync",
        "url": `${SITE_URL}/`,
        "logo": {
          "@type": "ImageObject",
          "url": `${SITE_URL}/opengraph.jpg`,
          "width": 1200,
          "height": 630,
        },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/#app`,
        "name": "Vital Sync",
        "url": `${SITE_URL}/`,
        "applicationCategory": "HealthApplication",
        "operatingSystem": "Web",
        "description": "Vital Sync turns your daily habits into an elite performance system. Complete missions, earn XP, build streaks, and rank up from Civilian to Champion.",
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "USD",
        },
        "publisher": { "@id": `${SITE_URL}/#organization` },
      },
    ],
  }),
};

const ROUTE_META = {
  "/": {
    title: "Vital Sync — Elite Performance &amp; Habit System",
    description:
      "Vital Sync turns your daily habits into an elite performance system. Complete missions, earn XP, build streaks, and rank up from Civilian to Champion.",
    robots: "index, follow",
    ogTitle: "Vital Sync — Elite Performance &amp; Habit System",
    ogDescription:
      "Vital Sync turns your daily habits into an elite performance system. Complete missions, earn XP, build streaks, and rank up from Civilian to Champion.",
    twitterTitle: "Vital Sync — Elite Performance &amp; Habit System",
    twitterDescription:
      "Vital Sync turns your daily habits into an elite performance system. Complete missions, earn XP, build streaks, and rank up from Civilian to Champion.",
    canonical: `${SITE_URL}/`,
  },
  "/login": {
    title: "Log In to Vital Sync | Access Your Mission Terminal",
    description:
      "Log in to Vital Sync to resume your missions, track your discipline score, and continue your journey to Champion.",
    robots: "noindex, follow",
    ogTitle: "Log In to Vital Sync",
    ogDescription:
      "Log in to Vital Sync to resume your missions, track your discipline score, and continue your journey to Champion.",
    twitterTitle: "Log In to Vital Sync",
    twitterDescription:
      "Log in to Vital Sync to resume your missions, track your discipline score, and continue your journey to Champion.",
    canonical: `${SITE_URL}/login`,
  },
  "/signup": {
    title: "Sign Up for Vital Sync | Begin Your Training Protocol",
    description:
      "Create your Vital Sync account and start building elite habits today. Complete daily missions, earn XP, and rank up to Champion.",
    robots: "noindex, follow",
    ogTitle: "Sign Up for Vital Sync",
    ogDescription:
      "Create your Vital Sync account and start building elite habits today. Complete daily missions, earn XP, and rank up to Champion.",
    twitterTitle: "Sign Up for Vital Sync",
    twitterDescription:
      "Create your Vital Sync account and start building elite habits today. Complete daily missions, earn XP, and rank up to Champion.",
    canonical: `${SITE_URL}/signup`,
  },
};

function buildHeadMeta(meta, url) {
  const tags = [
    `<title>${meta.title}</title>`,
    `<meta name="description" content="${meta.description}" />`,
    `<meta name="robots" content="${meta.robots}" />`,
    `<meta property="og:title" content="${meta.ogTitle}" />`,
    `<meta property="og:description" content="${meta.ogDescription}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${meta.canonical}" />`,
    `<meta property="og:image" content="${SITE_URL}/opengraph.jpg" />`,
    `<meta property="og:image:alt" content="${meta.ogTitle}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${meta.twitterTitle}" />`,
    `<meta name="twitter:description" content="${meta.twitterDescription}" />`,
    `<meta name="twitter:image" content="${SITE_URL}/opengraph.jpg" />`,
    `<link rel="canonical" href="${meta.canonical}" />`,
  ];
  if (STRUCTURED_DATA[url]) {
    tags.push(
      `<script type="application/ld+json">${STRUCTURED_DATA[url]}</script>`
    );
  }
  return tags.join("\n    ");
}

/**
 * Strip Helmet-injected head tags from the SSR body HTML.
 * react-helmet-async renders <title>, <meta>, and <link rel="canonical">
 * elements inline at the top of the component output when using renderToString.
 * Those belong in <head> only; we inject them via the placeholder so they must
 * be removed from the body string to avoid duplicates.
 */
function stripHelmetTagsFromBody(html) {
  // Remove <title>...</title>
  html = html.replace(/<title>[\s\S]*?<\/title>/g, "");
  // Remove self-closing <meta ... /> and <meta ...> tags
  html = html.replace(/<meta\s[^>]*\/?>/g, "");
  // Remove self-closing <link rel="canonical" ... /> tags
  html = html.replace(/<link\s+rel="canonical"[^>]*\/?>/g, "");
  // Remove self-closing <link rel="preload" ... /> tags emitted by Helmet
  html = html.replace(/<link\s+rel="preload"[^>]*\/?>/g, "");
  // Remove <script type="application/ld+json">...</script>
  html = html.replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/g, "");
  return html;
}

const ROUTES = ["/", "/login", "/signup"];

for (const url of ROUTES) {
  console.log(`Prerendering ${url}...`);

  const { html: rawHtml } = render(url);
  const bodyHtml = stripHelmetTagsFromBody(rawHtml);
  const meta = ROUTE_META[url];

  let page = template;

  // Replace the <!--head-meta--> placeholder with per-route head tags
  page = page.replace("<!--head-meta-->", buildHeadMeta(meta, url));

  // Inject SSR body content (Helmet tags already stripped)
  page = page.replace(
    '<div id="root"></div>',
    `<div id="root">${bodyHtml}</div>`
  );

  const outputDir =
    url === "/"
      ? resolve(artifactDir, "dist/public")
      : resolve(artifactDir, `dist/public${url}`);

  mkdirSync(outputDir, { recursive: true });
  writeFileSync(resolve(outputDir, "index.html"), page, "utf-8");
  console.log(`  -> written to ${outputDir}/index.html`);
}

console.log("Prerender complete.");
