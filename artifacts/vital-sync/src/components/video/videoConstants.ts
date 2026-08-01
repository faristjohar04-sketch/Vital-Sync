/**
 * Shared constants for the video branding feature.
 *
 * Keeping these in one place ensures the live preview, portrait thumbnail,
 * canvas exporter, and Scene1 all fall back to identical values — any drift
 * is caught at import time rather than discovered manually.
 */

/** Canonical fallback tagline — used by VideoPage (preview + export) and Scene1. */
export const DEFAULT_TAGLINE = 'STAY IN SYNC.';

/**
 * Canonical two-word app title — used by VideoPage (preview + export) and the
 * canvas renderer.  Exporting this constant means any change to the default
 * title is caught at import time rather than discovered visually.
 */
export const DEFAULT_TITLE_WORDS: [string, string] = ['Vital', 'Sync'];
