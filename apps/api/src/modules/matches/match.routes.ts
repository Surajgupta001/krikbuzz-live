
import { Router } from "express";
import { createMatchController, listMatchesController, getMatchController, updateMatchController } from "./match.controller.js";
import { Role } from "../../generated/prisma/client.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";

export const matchRouter = Router();

// Public routes
matchRouter.get("/", listMatchesController);
matchRouter.get("/:id", getMatchController);

// Admin-only routes
matchRouter.post("/", authenticate, authorize(Role.ADMIN), createMatchController);
matchRouter.patch("/:id", authenticate, authorize(Role.ADMIN), updateMatchController);
