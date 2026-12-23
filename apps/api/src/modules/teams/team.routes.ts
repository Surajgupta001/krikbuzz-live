
import { Router } from "express";
import { createTeamController, deleteTeamController, getTeamByIdController, getTeamPlayersController, getTeamsController, updateTeamController } from "./team.controller.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";

const router = Router();

router.get("/", getTeamsController);
router.get("/:id/players", getTeamPlayersController);
router.get("/:id", getTeamByIdController);

router.post("/", authenticate, authorize("ADMIN"), createTeamController);
router.patch("/:id", authenticate, authorize("ADMIN"), updateTeamController);
router.delete("/:id", authenticate, authorize("ADMIN"), deleteTeamController);

export default router;
