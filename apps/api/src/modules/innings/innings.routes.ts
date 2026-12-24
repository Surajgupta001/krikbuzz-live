import { Router } from "express";
import { Role } from "../../generated/prisma/client.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";
import { createInningsController, getInningsController, getMatchInningsController } from "./innings.controller.js";

export const inningsRouter = Router();

inningsRouter.get("/match/:matchId", getMatchInningsController);
inningsRouter.get("/:id", getInningsController);

inningsRouter.post("/", authenticate, authorize(Role.ADMIN), createInningsController);