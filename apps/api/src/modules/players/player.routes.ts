
import { Router } from "express";

import { assignPlayerTeamController, createPlayerController, deletePlayerController, getPlayerByIdController, getPlayersController, updatePlayerController } from "./player.controller.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";
import { Role } from "../../generated/prisma/client.js";

const router = Router();

router.get("/", getPlayersController);
router.get("/:id", getPlayerByIdController);

router.post("/", authenticate, authorize(Role.ADMIN), createPlayerController);
router.patch("/:id/team", authenticate, authorize(Role.ADMIN), assignPlayerTeamController);
router.patch("/:id", authenticate, authorize(Role.ADMIN), updatePlayerController);
router.delete("/:id", authenticate, authorize(Role.ADMIN), deletePlayerController);

export default router;
