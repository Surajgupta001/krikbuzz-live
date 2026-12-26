
import { Router } from "express";
import { applyFollowOnController, createMatchController, finalizeMatchController, getMatchResultController, listMatchesController, getMatchController, updateMatchController } from "./match.controller.js";
import { Role } from "../../generated/prisma/client.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";
import { assignPlayerOfMatchController } from "../statistics/statistics.controller.js";

export const matchRouter = Router();

// Public routes
matchRouter.get("/", listMatchesController);
matchRouter.get("/:id/result", getMatchResultController);
matchRouter.get("/:id", getMatchController);

// Admin-only routes
matchRouter.post("/", authenticate, authorize(Role.ADMIN), createMatchController);
matchRouter.patch("/:id", authenticate, authorize(Role.ADMIN), updateMatchController);
matchRouter.post("/:id/follow-on", authenticate, authorize(Role.ADMIN), applyFollowOnController);
matchRouter.post("/:id/finalize/:resultType", authenticate, authorize(Role.ADMIN), finalizeMatchController);
matchRouter.patch("/:matchId/player-of-the-match", authenticate, authorize(Role.ADMIN), assignPlayerOfMatchController);
