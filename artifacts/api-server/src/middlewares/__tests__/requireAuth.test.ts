import { describe, expect, it, vi } from "vitest";

const { mockGetAuth } = vi.hoisted(() => ({
  mockGetAuth: vi.fn(),
}));

vi.mock("@clerk/express", () => ({
  getAuth: mockGetAuth,
}));

import { requireAuth } from "../requireAuth";

describe("requireAuth", () => {
  it.each([
    "/squads",
    "/squads/my",
    "/squads/leaderboard",
    "/squads/join",
  ])("protects %s when no authenticated user is present", (path) => {
    mockGetAuth.mockReturnValue({ userId: null });
    const req = { path };
    const json = vi.fn();
    const res = { status: vi.fn().mockReturnValue({ json }) };
    const next = vi.fn();

    requireAuth(req as never, res as never, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({ error: "Authentication required" });
    expect(next).not.toHaveBeenCalled();
  });
});