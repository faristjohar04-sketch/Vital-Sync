import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockDbSelect,
  mockDbInsert,
  mockEq,
  mockAnd,
  mockGte,
  mockInArray,
  squadsTable,
  userSquadTable,
  missionsTable,
  workoutsTable,
} = vi.hoisted(() => ({
  mockDbSelect: vi.fn(),
  mockDbInsert: vi.fn(),
  mockEq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
  mockAnd: vi.fn((...conditions: unknown[]) => conditions),
  mockGte: vi.fn((column: unknown, value: unknown) => ({ column, value })),
  mockInArray: vi.fn((column: unknown, values: unknown[]) => ({ column, values })),
  squadsTable: {
    id: "squads.id",
    slug: "squads.slug",
    status: "squads.status",
  },
  userSquadTable: {
    userId: "user_squad.user_id",
    squadId: "user_squad.squad_id",
    status: "user_squad.status",
  },
  missionsTable: {
    userId: "missions.user_id",
    date: "missions.date",
    completed: "missions.completed",
    xpReward: "missions.xp_reward",
  },
  workoutsTable: {
    userId: "workouts.user_id",
    loggedAt: "workouts.logged_at",
  },
}));

vi.mock("@workspace/db", () => ({
  db: {
    select: (...args: unknown[]) => mockDbSelect(...args),
    insert: (...args: unknown[]) => mockDbInsert(...args),
  },
  squadsTable,
  userSquadTable,
  missionsTable,
  workoutsTable,
}));

vi.mock("drizzle-orm", () => ({
  and: (...conditions: unknown[]) => mockAnd(...conditions),
  eq: (column: unknown, value: unknown) => mockEq(column, value),
  gte: (column: unknown, value: unknown) => mockGte(column, value),
  inArray: (column: unknown, values: unknown[]) => mockInArray(column, values),
}));

import squadsRouter from "../squads";

type Squad = {
  id: number;
  name: string;
  slug: string;
  description: string;
  color: string;
  privacy: string;
  status: string;
  memberCount: number;
  joinMethod: string;
  maxMembers: number;
};

const publicSquad: Squad = {
  id: 1,
  name: "Public Squad",
  slug: "public",
  description: "",
  color: "primary",
  privacy: "public",
  status: "active",
  memberCount: 0,
  joinMethod: "open",
  maxMembers: 50,
};

const privateSquad: Squad = {
  ...publicSquad,
  id: 2,
  name: "Private Squad",
  slug: "private",
  privacy: "private",
};

const existingDefaultSquads = [
  { id: 1, slug: "discipline" },
  { id: 2, slug: "warrior" },
  { id: 3, slug: "consistency" },
  { id: 4, slug: "elite" },
];

function routeHandler(path: string) {
  const router = squadsRouter as unknown as {
    stack: Array<{
      route?: {
        path: string;
        stack: Array<{ handle: (req: unknown, res: unknown) => Promise<void> }>;
      };
    }>;
  };
  const layer = router.stack.find((entry) => entry.route?.path === path);
  if (!layer?.route) throw new Error(`Route not found: ${path}`);
  return layer.route.stack[0].handle;
}

function setupDatabase({
  memberships = [],
  squads = [publicSquad, privateSquad],
}: {
  memberships?: Array<{ squadId: number }>;
  squads?: Squad[];
} = {}) {
  const selectResults = [
    existingDefaultSquads,
    squads,
    memberships,
    ...squads.map(() => []),
  ];
  let selectCall = 0;
  mockDbSelect.mockImplementation(() => {
    const result = selectResults[selectCall++] ?? [];
    if (selectCall === 1) {
      return { from: vi.fn().mockResolvedValue(result) };
    }
    return {
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(result),
      }),
    };
  });
  mockDbInsert.mockReturnValue({
    values: vi.fn().mockResolvedValue(undefined),
  });
}

function response() {
  return {
    json: vi.fn(),
    status: vi.fn().mockReturnThis(),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("squad discovery routes", () => {
  it("excludes private squads for a nonmember while retaining public squads", async () => {
    setupDatabase();
    const res = response();

    await routeHandler("/squads")({ userId: "unrelated-user" }, res);

    expect(res.json).toHaveBeenCalledWith([
      expect.objectContaining({ id: publicSquad.id }),
    ]);
    expect(res.json.mock.calls[0][0]).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: privateSquad.id })]),
    );
  });

  it("includes a private squad for its active member", async () => {
    setupDatabase({ memberships: [{ squadId: privateSquad.id }] });
    const res = response();

    await routeHandler("/squads")({ userId: "private-member" }, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ id: publicSquad.id }),
        expect.objectContaining({ id: privateSquad.id }),
      ]),
    );
  });

  it("uses the same visibility policy for the leaderboard", async () => {
    setupDatabase();
    const res = response();

    await routeHandler("/squads/leaderboard")({ userId: "unrelated-user" }, res);

    expect(res.json).toHaveBeenCalledWith([
      expect.objectContaining({
        squad: expect.objectContaining({ id: publicSquad.id }),
      }),
    ]);
    expect(res.json.mock.calls[0][0]).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          squad: expect.objectContaining({ id: privateSquad.id }),
        }),
      ]),
    );
  });

  it("includes a private leaderboard entry for its active member", async () => {
    setupDatabase({ memberships: [{ squadId: privateSquad.id }] });
    const res = response();

    await routeHandler("/squads/leaderboard")({ userId: "private-member" }, res);

    expect(res.json.mock.calls[0][0]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          squad: expect.objectContaining({ id: privateSquad.id }),
        }),
      ]),
    );
  });
});