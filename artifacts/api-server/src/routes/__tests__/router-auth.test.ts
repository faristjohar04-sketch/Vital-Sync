import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import express from "express";
import { createServer, type Server } from "node:http";

const { mockGetAuth } = vi.hoisted(() => ({
  mockGetAuth: vi.fn(),
}));

vi.mock("@clerk/express", () => ({
  getAuth: mockGetAuth,
}));

import router from "../index";

const app = express();
app.use("/api", router);

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Expected the test server to listen on a TCP port");
  }
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
});

describe("unauthenticated squad endpoints", () => {
  it.each([
    ["GET /api/squads", "/api/squads", "GET"],
    ["GET /api/squads/leaderboard", "/api/squads/leaderboard", "GET"],
    ["GET /api/squads/my", "/api/squads/my", "GET"],
    ["POST /api/squads/join", "/api/squads/join", "POST"],
  ])("%s returns 401 before its route handler", async (_name, path, method) => {
    mockGetAuth.mockReturnValue({ userId: null });

    const response = await fetch(`${baseUrl}${path}`, { method });

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Authentication required",
    });
  });
});