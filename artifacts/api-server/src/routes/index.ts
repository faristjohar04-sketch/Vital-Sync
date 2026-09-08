import { Router, type IRouter } from "express";
import { requireAuth } from "../middlewares/requireAuth";
import healthRouter from "./health";
import profileRouter from "./profile";
import statsRouter from "./stats";
import missionsRouter from "./missions";
import mealsRouter from "./meals";
import workoutsRouter from "./workouts";
import coachRouter from "./coach";
import challengesRouter from "./challenges";
import badgesRouter from "./badges";
import bossBattlesRouter from "./boss-battles";
import dailyRewardRouter from "./daily-reward";
import goalsRouter from "./goals";
import waterRouter from "./water";
import recoveryRouter from "./recovery";
import alignmentRouter from "./alignment";
import squadsRouter from "./squads";
import streakFreezeRouter from "./streak-freeze";
import evidenceRouter from "./evidence";
import stripeRouter from "./stripe";
import pushRouter from "./push";
import onboardingRouter from "./onboarding";
import analyticsRouter from "./analytics";
import directivesRouter from "./directives";

const router: IRouter = Router();

// ─── Authentication ──────────────────────────────────────────────────────────
// requireAuth enforces Clerk auth on every route.
// PUBLIC_PATHS inside the middleware exempts: /healthz, /stripe/products,
// and /push/vapid-public-key so they remain accessible without a session.
router.use(requireAuth);

// ─── Routes ──────────────────────────────────────────────────────────────────
router.use(healthRouter);
router.use(profileRouter);
router.use(statsRouter);
router.use(missionsRouter);
router.use(mealsRouter);
router.use(workoutsRouter);
router.use(coachRouter);
router.use(challengesRouter);
router.use(badgesRouter);
router.use(bossBattlesRouter);
router.use(dailyRewardRouter);
router.use(goalsRouter);
router.use(waterRouter);
router.use(recoveryRouter);
router.use(alignmentRouter);
router.use(directivesRouter);
router.use(squadsRouter);
router.use(streakFreezeRouter);
router.use(evidenceRouter);
router.use(stripeRouter);
router.use(pushRouter);
router.use(onboardingRouter);
router.use(analyticsRouter);

export default router;
