import { Router } from "express";

import { signupController, loginController, logoutController, forgotPasswordController } from "./auth.controller.js";
import { authenticate } from "./auth.middleware.js";
import { meController } from "./me.controller.js";

export const authRouter = Router();

authRouter.post("/signup", signupController);
authRouter.post("/login", loginController);
authRouter.post("/logout", logoutController);
authRouter.post("/forgot-password", forgotPasswordController);
authRouter.get("/me", authenticate, meController);