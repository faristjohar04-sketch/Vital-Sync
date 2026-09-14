import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockDbSelect,
  mockDbInsert,
  mockDbUpdate,
  mockDbDelete,
  mockEq,
  mockAnd,
  mockDesc,
  mockGetOrCreateProfile,
  workoutsTable,
  profileTable,
} = vi.hoisted(() => ({
  mockDbSelect: vi.fn(),
  mockDbInsert: vi.fn(),
  mockDbUpdate: vi.fn(),
  mockDbDelete: vi.fn(),
  mockEq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
  mockAnd: vi.fn((...conditions: unknown[]) => conditions),
  mockDesc: vi.fn((column: unknown) => ({ descending: column })),
  mockGetOrCreateProfile: vi.fn(),
  workoutsTable: {
    id: "workouts.id",
    userId: "workouts.user_id",
    loggedAt: "workouts.logged_at",
  },
  profileTable: {
    id: "profile.id",
  },
}));

vi.mock("@workspace/db", () => ({
  db: {
    select: (...args: unknown[]) => mockDbSelect(...args),
    insert: (...args: unknown[]) => mockDbInsert(...args),
    update: (...args: unknown[]) => mockDbUpdate(...args),
    delete: (...args: unknown[]) => mockDbDelete(...args),
  },
  workoutsTable,
  profileTable,
}));

vi.mock("drizzle-orm", () => ({
  and: (...conditions: unknown[]) => mockAnd(...conditions),
  desc: (column: unknown) => mockDesc(column),
  eq: (column: unknown, value: unknown) => mockEq(column, value),
}));

vi.mock("../profile", () => ({
  getOrCreateProfile: (...args: unknown[]) => mockGetOrCreateProfile(...args),
}));

import workoutsRouter from "../workouts";

type Workout = {
  id: number;
  userId: string;
  name: string;
  duration: number;
  type: string;
  notes: string | null;
};

function routeHandler(path: string, method: "get" | "post" | "delete") {
  const router = workoutsRouter as unknown as {
    stack: Array<{
      route?: {
        path: string;
        stack: Array<{ handle: (req: unknown, res: unknown) => Promise<void> }>;
        methods: Record<string, boolean>;
      };
    }>;
  };
  const layer = router.stack.find(
    (entry) => entry.route?.path === path && entry.route.methods[method],
  );
  if (!layer?.route) throw new Error(`Route not found: ${method.toUpperCase()} ${path}`);
  return layer.route.stack[0].handle;
}

function response() {
  return {
    json: vi.fn(),
    status: vi.fn().mockReturnThis(),
    send: vi.fn(),
  };
}

function setupProfileUpdate() {
  mockDbUpdate.mockReturnValue({
    set: vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("workout ownership scoping", () => {
  it("lists only rows matched by the authenticated user's userId predicate", async () => {
    const userA = "user-a";
    const userB = "user-b";
    const rows: Workout[] = [
      { id: 1, userId: userA, name: "User A workout", duration: 30, type: "run", notes: null },
      { id: 2, userId: userB, name: "User B workout", duration: 45, type: "ride", notes: null },
    ];
    const res = response();

    mockDbSelect.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn((condition: { column: string; value: string }) => ({
          orderBy: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue(
              rows.filter((row) => row.userId === condition.value),
            ),
          }),
        })),
      }),
    });

    await routeHandler("/workouts", "get")({ userId: userA }, res);

    expect(mockEq).toHaveBeenCalledWith(workoutsTable.userId, userA);
    expect(res.json).toHaveBeenCalledWith([rows[0]]);
    expect(res.json).not.toHaveBeenCalledWith(expect.arrayContaining([rows[1]]));
  });

  it("combines workout id and authenticated userId when deleting", async () => {
    const userA = "user-a";
    const userB = "user-b";
    const where = vi.fn().mockResolvedValue(undefined);
    const res = response();
    mockDbDelete.mockReturnValue({ where });

    await routeHandler("/workouts/:workoutId", "delete")(
      { userId: userB, params: { workoutId: "1" } },
      res,
    );

    const idCondition = { column: workoutsTable.id, value: 1 };
    const ownerCondition = { column: workoutsTable.userId, value: userB };
    expect(mockEq).toHaveBeenCalledWith(workoutsTable.id, 1);
    expect(mockEq).toHaveBeenCalledWith(workoutsTable.userId, userB);
    expect(mockAnd).toHaveBeenCalledWith(idCondition, ownerCondition);
    expect(where).toHaveBeenCalledWith([idCondition, ownerCondition]);
    expect(where).not.toHaveBeenCalledWith([idCondition, { column: workoutsTable.userId, value: userA }]);
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it("inserts the authenticated identity instead of a client-supplied userId", async () => {
    const userA = "user-a";
    const userB = "user-b";
    const insertedWorkout: Workout = {
      id: 1,
      userId: userA,
      name: "Morning run",
      duration: 30,
      type: "run",
      notes: null,
    };
    const values = vi.fn().mockReturnValue({
      returning: vi.fn().mockResolvedValue([insertedWorkout]),
    });
    mockDbInsert.mockReturnValue({ values });
    mockGetOrCreateProfile.mockResolvedValue({
      id: 10,
      xp: 100,
      totalWorkoutsLogged: 2,
    });
    setupProfileUpdate();
    const res = response();

    await routeHandler("/workouts", "post")(
      {
        userId: userA,
        body: {
          userId: userB,
          name: "Morning run",
          duration: "30",
          type: "run",
          notes: "",
        },
      },
      res,
    );

    expect(mockDbInsert).toHaveBeenCalledWith(workoutsTable);
    expect(values).toHaveBeenCalledWith({
      userId: userA,
      name: "Morning run",
      duration: 30,
      type: "run",
      notes: null,
    });
    expect(values).not.toHaveBeenCalledWith(expect.objectContaining({ userId: userB }));
    expect(mockGetOrCreateProfile).toHaveBeenCalledWith(userA);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(insertedWorkout);
  });
});