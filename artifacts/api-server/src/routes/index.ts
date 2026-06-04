import { Router, type IRouter } from "express";
import healthRouter from "./health";
import profileRouter from "./profile";
import statsRouter from "./stats";
import missionsRouter from "./missions";
import mealsRouter from "./meals";
import workoutsRouter from "./workouts";
import coachRouter from "./coach";
import challengesRouter from "./challenges";

const router: IRouter = Router();

router.use(healthRouter);
router.use(profileRouter);
router.use(statsRouter);
router.use(missionsRouter);
router.use(mealsRouter);
router.use(workoutsRouter);
router.use(coachRouter);
router.use(challengesRouter);

export default router;
