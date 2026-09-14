import { Router } from "express";
import { db } from "@workspace/db";
import { squadsTable, userSquadTable, missionsTable, workoutsTable } from "@workspace/db";
import { and, eq, gte, inArray } from "drizzle-orm";
import { type AuthedRequest } from "../middlewares/requireAuth";
import { filterVisibleSquads } from "./squad-visibility";

const router = Router();

// These are real, system-created public groups — not fake members or activity.
// Their statistics are always derived from authenticated memberships and verified
// mission/workout records below.
const DEFAULT_SQUADS = [
  { id: 1, name: "Discipline Squad", slug: "discipline", description: "Elite operatives who never miss a day.", color: "primary" },
  { id: 2, name: "Warrior Squad", slug: "warrior", description: "Warriors who train through any obstacle.", color: "red" },
  { id: 3, name: "Consistency Squad", slug: "consistency", description: "Consistency beats intensity. Every single time.", color: "amber" },
  { id: 4, name: "Elite Squad", slug: "elite", description: "The highest-performing operatives on the platform.", color: "violet" },
] as const;

const WORKOUT_XP = 50;
const COMPLETION_TARGET = 0.6;

function dateKey(offsetDays = 0) {
  return new Date(Date.now() - offsetDays * 86400000).toISOString().split("T")[0];
}

async function ensureDefaultSquads() {
  const existing = await db.select({ id: squadsTable.id, slug: squadsTable.slug }).from(squadsTable);
  for (const squad of DEFAULT_SQUADS) {
    if (!existing.some((row) => row.id === squad.id || row.slug === squad.slug)) {
      await db.insert(squadsTable).values({
        ...squad,
        memberCount: 0,
        privacy: "public",
        joinMethod: "open",
        status: "active",
      });
    }
  }
}

type SquadRow = typeof squadsTable.$inferSelect;

async function getMemberIds(squadId: number) {
  const rows = await db
    .select({ userId: userSquadTable.userId })
    .from(userSquadTable)
    .where(and(
      eq(userSquadTable.squadId, squadId),
      eq(userSquadTable.status, "active"),
    ));
  return [...new Set(rows.map((row) => row.userId).filter((id): id is string => Boolean(id)))];
}

async function getRealSquadStats(squad: SquadRow) {
  const memberIds = await getMemberIds(squad.id);
  const memberCount = memberIds.length;

  if (memberCount === 0) {
    return {
      id: squad.id,
      name: squad.name,
      slug: squad.slug,
      memberCount: 0,
      completedToday: 0,
      completionPct: 0,
      weeklyStreak: 0,
      description: squad.description,
      color: squad.color,
      weeklyCompletionPct: 0,
      weeklyXp: 0,
      consistencyDays: 0,
    };
  }

  const weekStart = dateKey(6);
  const weekStartDate = new Date(`${weekStart}T00:00:00.000Z`);
  const [missions, workouts] = await Promise.all([
    db
      .select({
        userId: missionsTable.userId,
        date: missionsTable.date,
        xpReward: missionsTable.xpReward,
      })
      .from(missionsTable)
      .where(and(
        inArray(missionsTable.userId, memberIds),
        eq(missionsTable.completed, true),
        gte(missionsTable.date, weekStart),
      )),
    db
      .select({ userId: workoutsTable.userId })
      .from(workoutsTable)
      .where(and(
        inArray(workoutsTable.userId, memberIds),
        gte(workoutsTable.loggedAt, weekStartDate),
      )),
  ]);

  const completionsByDate = new Map<string, Set<string>>();
  let missionXp = 0;
  for (const mission of missions) {
    if (!mission.userId) continue;
    missionXp += mission.xpReward;
    const completed = completionsByDate.get(mission.date) ?? new Set<string>();
    completed.add(mission.userId);
    completionsByDate.set(mission.date, completed);
  }

  const completedToday = completionsByDate.get(dateKey())?.size ?? 0;
  const completionPct = Math.round((completedToday / memberCount) * 100);

  let totalDailyPct = 0;
  let consistencyDays = 0;
  for (let day = 0; day < 7; day++) {
    const completions = completionsByDate.get(dateKey(day))?.size ?? 0;
    const pct = completions / memberCount;
    totalDailyPct += pct;
    if (pct >= COMPLETION_TARGET) consistencyDays++;
  }

  // A squad streak means at least 60% of actual members completed a mission
  // each day. No members or no activity produces zero — never simulated data.
  let weeklyStreak = 0;
  for (let day = 0; day < 21; day++) {
    const completions = completionsByDate.get(dateKey(day))?.size ?? 0;
    if (completions / memberCount < COMPLETION_TARGET) break;
    weeklyStreak++;
  }

  return {
    id: squad.id,
    name: squad.name,
    slug: squad.slug,
    memberCount,
    completedToday,
    completionPct,
    weeklyStreak,
    description: squad.description,
    color: squad.color,
    weeklyCompletionPct: Math.round((totalDailyPct / 7) * 100),
    weeklyXp: missionXp + workouts.length * WORKOUT_XP,
    consistencyDays,
  };
}

function getAccountabilityMessage(
  squadName: string,
  memberCount: number,
  completionPct: number,
  weeklyStreak: number,
  completed: boolean,
) {
  if (memberCount <= 1) {
    return completed
      ? "You put the first real points on the board. Invite an operative to train beside you."
      : "Your squad is just getting started. Complete today's mission to set the standard.";
  }
  if (completed) return `You helped ${squadName} reach ${completionPct}% today. Solid work, operative.`;
  if (weeklyStreak >= 7) return `Don't break the squad streak. ${squadName} is counting on you.`;
  if (completionPct >= 80) return `${squadName} is at ${completionPct}% — help push it to 100%.`;
  return `${squadName} needs you. Complete today's mission to help the team.`;
}

async function getMembership(userId: string) {
  const [membership] = await db
    .select()
    .from(userSquadTable)
    .where(and(eq(userSquadTable.userId, userId), eq(userSquadTable.status, "active")))
    .limit(1);
  return membership;
}

async function getActiveMemberSquadIds(userId: string) {
  const memberships = await db
    .select({ squadId: userSquadTable.squadId })
    .from(userSquadTable)
    .where(and(eq(userSquadTable.userId, userId), eq(userSquadTable.status, "active")));
  return new Set(memberships.map((membership) => membership.squadId));
}

async function getTodayCompletion(userId: string) {
  const [todayMission] = await db
    .select({ completed: missionsTable.completed })
    .from(missionsTable)
    .where(and(eq(missionsTable.userId, userId), eq(missionsTable.date, dateKey())))
    .limit(1);
  return todayMission?.completed ?? false;
}

async function getMySquadPayload(userId: string) {
  const membership = await getMembership(userId);
  if (!membership) {
    return { joined: false, squad: null, accountabilityMessage: null, squadContributionMessage: null };
  }

  const [squad] = await db
    .select()
    .from(squadsTable)
    .where(and(eq(squadsTable.id, membership.squadId), eq(squadsTable.status, "active")))
    .limit(1);

  if (!squad) {
    return { joined: false, squad: null, accountabilityMessage: null, squadContributionMessage: null };
  }

  const [stats, completed] = await Promise.all([
    getRealSquadStats(squad),
    getTodayCompletion(userId),
  ]);
  const { weeklyCompletionPct: _weeklyCompletionPct, weeklyXp: _weeklyXp, consistencyDays: _consistencyDays, ...squadStats } = stats;

  return {
    joined: true,
    squad: squadStats,
    accountabilityMessage: getAccountabilityMessage(
      squad.name,
      stats.memberCount,
      stats.completionPct,
      stats.weeklyStreak,
      completed,
    ),
    squadContributionMessage: completed
      ? `Your mission contributed real progress to ${squad.name} today.`
      : null,
  };
}

router.get("/squads", async (req, res) => {
  const { userId } = req as AuthedRequest;
  await ensureDefaultSquads();
  const squads = await db
    .select()
    .from(squadsTable)
    .where(eq(squadsTable.status, "active"));
  const visibleSquads = filterVisibleSquads(squads, await getActiveMemberSquadIds(userId));
  const stats = await Promise.all(visibleSquads.map(getRealSquadStats));
  res.json(stats.map(({ weeklyCompletionPct: _weeklyCompletionPct, weeklyXp: _weeklyXp, consistencyDays: _consistencyDays, ...squad }) => squad));
});

router.get("/squads/my", async (req, res) => {
  const { userId } = req as AuthedRequest;
  await ensureDefaultSquads();
  res.json(await getMySquadPayload(userId));
});

router.post("/squads/join", async (req, res) => {
  const { userId } = req as AuthedRequest;
  await ensureDefaultSquads();
  const squadId = Number(req.body.squadId);
  if (!Number.isInteger(squadId)) {
    res.status(400).json({ error: "A valid squad is required." });
    return;
  }

  const [squad] = await db
    .select()
    .from(squadsTable)
    .where(and(eq(squadsTable.id, squadId), eq(squadsTable.status, "active")))
    .limit(1);
  if (!squad || squad.privacy !== "public" || squad.joinMethod !== "open") {
    res.status(400).json({ error: "This squad is not open to join." });
    return;
  }

  const memberIds = await getMemberIds(squad.id);
  const existing = await getMembership(userId);
  if (!memberIds.includes(userId) && memberIds.length >= squad.maxMembers) {
    res.status(400).json({ error: "This squad has reached its member limit." });
    return;
  }

  if (existing) {
    await db
      .update(userSquadTable)
      .set({ squadId: squad.id, role: "member", status: "active" })
      .where(eq(userSquadTable.id, existing.id));
  } else {
    await db.insert(userSquadTable).values({ userId, squadId: squad.id, role: "member", status: "active" });
  }

  res.json(await getMySquadPayload(userId));
});

router.get("/squads/leaderboard", async (req, res) => {
  const { userId } = req as AuthedRequest;
  await ensureDefaultSquads();
  const squads = await db
    .select()
    .from(squadsTable)
    .where(eq(squadsTable.status, "active"));
  const visibleSquads = filterVisibleSquads(squads, await getActiveMemberSquadIds(userId));

  const entries = await Promise.all(visibleSquads.map(async (squad) => {
    const stats = await getRealSquadStats(squad);
    const { weeklyCompletionPct, weeklyXp, consistencyDays, ...squadStats } = stats;
    return { squad: squadStats, weeklyCompletionPct, weeklyXp, consistencyDays };
  }));

  entries.sort((a, b) => b.weeklyXp - a.weeklyXp || b.weeklyCompletionPct - a.weeklyCompletionPct);
  res.json(entries.map((entry, index) => ({ rank: index + 1, ...entry })));
});

export default router;