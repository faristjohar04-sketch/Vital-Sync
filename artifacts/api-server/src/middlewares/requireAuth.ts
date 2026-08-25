import { type Request, type Response, type NextFunction } from "express";
import { getAuth } from "@clerk/express";

// Paths that do not require authentication.
const PUBLIC_PATHS = new Set([
  "/healthz",
  "/stripe/products",
  "/push/vapid-public-key",
  "/analytics/events",
]);

export interface AuthedRequest extends Request {
  userId: string;
}

/**
 * Middleware that enforces Clerk authentication on all routes except the
 * explicitly declared public paths above.
 *
 * Populates `req.userId` with the authenticated Clerk user ID so route
 * handlers can scope database queries without trusting client-supplied IDs.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  // Skip auth for public endpoints
  if (PUBLIC_PATHS.has(req.path)) {
    next();
    return;
  }

  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  (req as AuthedRequest).userId = userId;
  next();
}
