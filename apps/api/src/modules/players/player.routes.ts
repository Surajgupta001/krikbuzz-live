
import { Router } from "express";

import { assignPlayerTeamController, createPlayerController, deletePlayerController, getPlayerByIdController, getPlayersController, updatePlayerController } from "./player.controller.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";

const router = Router();

router.get("/", getPlayersController);
router.get("/:id", getPlayerByIdController);

router.post("/", authenticate, authorize("ADMIN"), createPlayerController);
router.patch("/:id/team", authenticate, authorize("ADMIN"), assignPlayerTeamController);
router.patch("/:id", authenticate, authorize("ADMIN"), updatePlayerController);
router.delete("/:id", authenticate, authorize("ADMIN"), deletePlayerController);

export default router;
