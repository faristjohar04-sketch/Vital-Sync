import { Router } from "express";
import { db } from "@workspace/db";
import { squadsTable, userSquadTable, missionsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { getOrCreateProfile } from "./profile";
import { type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

const SQUAD_SEEDS = [
  { id: 1, name: "Discipline Squad", slug: "discipline", memberCount: 25, description: "Elite operatives who never miss a day.", color: "primary" },
  { id: 2, name: "Warrior Squad", slug: "warrior", memberCount: 22, description: "Warriors who train through any obstacle.", color: "red" },
  { id: 3, name: "Consistency Squad", slug: "consistency", memberCount: 28, description: "Consistency beats intensity. Every single time.", color: "amber" },
  { id: 4, name: "Elite Squad", slug: "elite", memberCount: 18, description: "The highest-performing operatives on the platform.", color: "violet" },
];

async function ensureSquads() {
  const existing = await db.select().from(squadsTable);
  if (existing.length >= 4) return;
  for (const s of SQUAD_SEEDS) {
    const exists = existing.find(e => e.id === s.id || e.slug === s.slug);
    if (!exists) await db.insert(squadsTable).values(s);
  }
}

function dayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 1);
  return Math.floor((date.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

function seededRand(seed: number): number {
  const x = Math.sin(seed + 1) * 10000;
  return x - Math.floor(x);
}

// NOTE: Ghost completions are simulated seeded data (not real user activity).
// Real multiplayer Squads will be implemented in a future stage.
function getGhostCompletions(squadId: number, memberCount: number, date: Date): number {
  const day = dayOfYear(date);
  const s = seededRand(squadId * 1000 + day);
  const pct = 0.58 + s * 0.26;
  return Math.round(pct * (memberCount - 1));
}

function getWeeklyStreak(squadId: number, memberCount: number, userStreak: number): number {
  let streak = 0;
  const now = new Date();
  for (let i = 1; i <= 21; i++) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const ghost = getGhostCompletions(squadId, memberCount, d);
    const userDid = i <= userStreak ? 1 : 0;
    const pct = (ghost + userDid) / memberCount;
    if (pct >= 0.60) streak++;
    else break;
  }
  return streak;
}

function getWeeklyStats(squadId: number, memberCount: number, userStreak: number) {
  const now = new Date();
  let totalPct = 0;
  let consistencyDays = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const ghost = getGhostCompletions(squadId, memberCount, d);
    const userDid = i > 0 && i <= userStreak ? 1 : 0;
    const pct = (ghost + userDid) / memberCount;
    totalPct += pct;
    if (pct >= 0.60) consistencyDays++;
  }
  const baseXp = Math.round(seededRand(squadId * 777) * 2000) + memberCount * 50;
  return {
    weeklyCompletionPct: Math.round((totalPct / 7) * 100),
    weeklyXp: baseXp,
    consistencyDays,
  };
}

function buildSquadStats(
  seed: typeof SQUAD_SEEDS[number],
  userSquadId: number | null,
  userCompletedToday: boolean,
  userStreak: number,
) {
  const today = new Date();
  const ghostCompleted = getGhostCompletions(seed.id, seed.memberCount, today);
  const isUserSquad = userSquadId === seed.id;
  const completedToday = ghostCompleted + (isUserSquad && userCompletedToday ? 1 : 0);
  const completionPct = Math.round((completedToday / seed.memberCount) * 100);
  const weeklyStreak = getWeeklyStreak(seed.id, seed.memberCount, isUserSquad ? userStreak : 0);
  return {
    id: seed.id,
    name: seed.name,
    slug: seed.slug,
    memberCount: seed.memberCount,
    completedToday,
    completionPct,
    weeklyStreak,
    description: seed.description,
    color: seed.color,
  };
}

function getAccountabilityMessage(
  squadName: string,
  completionPct: number,
  weeklyStreak: number,
  completed: boolean,
): string {
  if (completed) return `You helped ${squadName} reach ${completionPct}% today. Solid work, operative.`;
  if (weeklyStreak >= 7) return `Don't break the squad streak. ${squadName} is counting on you.`;
  if (completionPct >= 80) return `${squadName} is at ${completionPct}% — help push it to 100%.`;
  if (completionPct < 50) return `${squadName} needs you. Only ${completionPct}% completed today. Step up.`;
  return `Your squad is counting on you. Complete today's mission to help ${squadName}.`;
}

async function getContext(userId: string) {
  const profile = await getOrCreateProfile(userId);
  const today = new Date().toISOString().split("T")[0];
  const [todayMission] = await db
    .select()
    .from(missionsTable)
    .where(and(eq(missionsTable.userId, userId), eq(missionsTable.date, today)))
    .limit(1);
  const [membership] = await db
    .select()
    .from(userSquadTable)
    .where(eq(userSquadTable.userId, userId))
    .limit(1);
  return {
    profile,
    userCompletedToday: todayMission?.completed ?? false,
    userSquadId: membership?.squadId ?? null,
    membership,
  };
}

router.get("/squads", async (req, res) => {
  const { userId } = req as AuthedRequest;
  await ensureSquads();
  const { profile, userCompletedToday, userSquadId } = await getContext(userId);
  const squads = SQUAD_SEEDS.map(s => buildSquadStats(s, userSquadId, userCompletedToday, profile.streak));
  res.json(squads);
});

router.get("/squads/my", async (req, res) => {
  const { userId } = req as AuthedRequest;
  await ensureSquads();
  const { profile, userCompletedToday, userSquadId, membership } = await getContext(userId);

  if (!membership) {
    res.json({ joined: false, squad: null, accountabilityMessage: null, squadContributionMessage: null });
    return;
  }

  const seed = SQUAD_SEEDS.find(s => s.id === userSquadId);
  if (!seed) {
    res.json({ joined: false, squad: null, accountabilityMessage: null, squadContributionMessage: null });
    return;
  }

  const squad = buildSquadStats(seed, userSquadId, userCompletedToday, profile.streak);
  const accountabilityMessage = getAccountabilityMessage(seed.name, squad.completionPct, squad.weeklyStreak, userCompletedToday);

  res.json({
    joined: true,
    squad,
    accountabilityMessage,
    squadContributionMessage: userCompletedToday
      ? `You helped your squad reach ${squad.completionPct}% completion today.`
      : null,
  });
});

router.post("/squads/join", async (req, res) => {
  const { userId } = req as AuthedRequest;
  await ensureSquads();
  const squadId = parseInt(req.body.squadId);
  const seed = SQUAD_SEEDS.find(s => s.id === squadId);
  if (!seed) { res.status(400).json({ error: "Invalid squad" }); return; }

  const [existing] = await db
    .select()
    .from(userSquadTable)
    .where(eq(userSquadTable.userId, userId))
    .limit(1);

  if (existing) {
    await db
      .update(userSquadTable)
      .set({ squadId })
      .where(eq(userSquadTable.id, existing.id));
  } else {
    await db.insert(userSquadTable).values({ userId, squadId });
  }

  const { profile, userCompletedToday } = await getContext(userId);
  const squad = buildSquadStats(seed, squadId, userCompletedToday, profile.streak);
  const accountabilityMessage = getAccountabilityMessage(seed.name, squad.completionPct, squad.weeklyStreak, userCompletedToday);

  res.json({
    joined: true,
    squad,
    accountabilityMessage,
    squadContributionMessage: userCompletedToday
      ? `You helped your squad reach ${squad.completionPct}% completion today.`
      : null,
  });
});

router.get("/squads/leaderboard", async (req, res) => {
  const { userId } = req as AuthedRequest;
  await ensureSquads();
  const { profile, userCompletedToday, userSquadId } = await getContext(userId);

  const entries = SQUAD_SEEDS.map(s => {
    const squad = buildSquadStats(s, userSquadId, userCompletedToday, profile.streak);
    const weeklyStats = getWeeklyStats(s.id, s.memberCount, userSquadId === s.id ? profile.streak : 0);
    return { squad, ...weeklyStats };
  });

  entries.sort((a, b) => b.weeklyCompletionPct - a.weeklyCompletionPct);
  res.json(entries.map((e, i) => ({ rank: i + 1, ...e })));
});

export default router;
