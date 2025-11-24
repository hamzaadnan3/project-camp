import { Router } from "express";
import {
  changePasswordHandler,
  forgotPasswordHandler,
  getCurrenUserHandler,
  logoutHandler,
  refreshAccessToken,
  resendVerificationEmailHandler,
  resetPasswordHandler,
  userLoginHandler,
  userRegistrationHandler,
  verifyEmailHandler,
} from "../controllers/user.controllers.js";
import {
  userChangePasswordValidator,
  userForgotPasswordValidator,
  userLoginValidator,
  userRegisterationValidator,
  userResetPasswordValidator,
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
router.post(
  "/forgot-password",
  userForgotPasswordValidator(),
  validator,
  forgotPasswordHandler,
);
router.post(
  "/reset-password/:resetPasswordToken",
  userResetPasswordValidator(),
  validator,
  resetPasswordHandler,
);
router.get("/verify-email/:verificationToken", verifyEmailHandler);

//protected routes
router.post("/logout", verifyJwt, logoutHandler);
router.post(
  "/change-password",
  userChangePasswordValidator(),
  validator,
  verifyJwt,
  changePasswordHandler,
);
router.post("/refresh-token", verifyJwt, refreshAccessToken);
router.get("/resend-email", verifyJwt, resendVerificationEmailHandler);
router.get("/user-detail", verifyJwt, getCurrenUserHandler);

export default router;
