// ── Vital Sync Auth Design System ──────────────────────────────────────────────
// Single source of truth for all auth-screen tokens.
// Import as: import { T } from '@/components/auth/theme';

export const T = {
  // Background
  BG:          "#080A0D",
  SURFACE:     "#11161C",
  INPUT_BG:    "#161B22",
  BORDER:      "#2A3140",
  BORDER_F:    "#57F542",   // focus green

  // Accent
  GREEN:       "#57F542",
  GREEN2:      "#3DD628",   // gradient tail
  GLOW:        "#57F542",   // ambient glow

  // Text
  WHITE:       "#FFFFFF",
  MUTED:       "#8B949E",
  MUTED2:      "#5A6270",

  // Semantic
  ERROR:       "#F85149",
  SUCCESS:     "#57F542",
  BLACK:       "#000000",
  GOOGLE_BG:   "#FFFFFF",

  // Geometry
  RADIUS:      14 as const,
  RADIUS_LG:   18 as const,
  INPUT_H:     58 as const,
  BTN_H:       56 as const,
};
