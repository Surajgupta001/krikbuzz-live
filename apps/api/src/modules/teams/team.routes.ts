
import { Router } from "express";
import { createTeamController, deleteTeamController, getTeamByIdController, getTeamPlayersController, getTeamsController, updateTeamController } from "./team.controller.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";
import { Role } from "../../generated/prisma/client.js";

const router = Router();

router.get("/", getTeamsController);
router.get("/:id/players", getTeamPlayersController);
router.get("/:id", getTeamByIdController);

router.post("/", authenticate, authorize(Role.ADMIN), createTeamController);
router.patch("/:id", authenticate, authorize(Role.ADMIN), updateTeamController);
router.delete("/:id", authenticate, authorize(Role.ADMIN), deleteTeamController);

export default router;
