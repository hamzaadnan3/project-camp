import { Router } from "express";
import {
  userLoginHandler,
  userRegistrationHandler,
} from "../controllers/user.controllers.js";
import {
  userLoginValidator,
  userRegisterationValidator,
} from "../validators/index.js";
import { validator } from "../middlewares/validator.middleware.js";

const router = Router();
router.get(
  "/register",
  userRegisterationValidator(),
  validator,
  userRegistrationHandler,
);
router.get("/login", userLoginValidator(), validator, userLoginHandler);

export default router;
