import { Router } from "express";
import { type AuthedRequest } from "../middlewares/requireAuth";
import { getOrCreateDailyDirective } from "../services/directives";
import { ensureTodayMission } from "./missions";

const router = Router();

router.get("/directives/today", async (req, res): Promise<void> => {
  const { userId } = req as AuthedRequest;
  const directive = await getOrCreateDailyDirective(userId);
  const mission = await ensureTodayMission(userId);
  res.json({ ...directive, primaryMissionId: mission.id, mission });
});

export default router;