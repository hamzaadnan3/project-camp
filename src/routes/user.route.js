import { Router } from "express";
import {
  logoutHandler,
  userLoginHandler,
  userRegistrationHandler,
} from "../controllers/user.controllers.js";
import {
  userLoginValidator,
  userRegisterationValidator,
} from "../validators/index.js";
import { validator } from "../middlewares/validator.middleware.js";
import { verifyJwt } from "../middlewares/auth.middleware.js";

const router = Router();
router.post(
  "/register",
  userRegisterationValidator(),
  validator,
  userRegistrationHandler,
);
router.post("/login", userLoginValidator(), validator, userLoginHandler);

//protected routes
router.post("/logout", verifyJwt, logoutHandler);

export default router;
