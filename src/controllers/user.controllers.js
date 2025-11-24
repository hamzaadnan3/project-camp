import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import { User } from "../models/user.models.js";
import { sendEmail, verifyEmailMailgenContent } from "../utils/mail.js";
import jwt from "jsonwebtoken";
const generateAccessAndRefreshToken = async (userId) => {
  try {
    const user = await User.findById(userId);
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    return { accessToken, refreshToken };
  } catch (error) {
    throw new ApiError(500, "Something went wrong in generate tokens");
  }
};

export const userRegistrationHandler = asyncHandler(async (req, res) => {
  const { email, username, password } = req.body;

  const existingUser = await User.findOne({
    $or: [{ email }, { username }],
  });
  if (existingUser) {
    throw new ApiError(409, "User already exist! Please signin.");
  }
  const user = await User.create({
    email,
    username,
    password,
    isEmailVerified: false,
  });

  const { unHashedToken, hashedToken, hashedExpiry } =
    user.generateTemporaryToken();
  user.isEmailVerifiedToken = hashedToken;
  user.isEmailVerifiedExpirey = hashedExpiry;

  await user.save({ validateBeforeSave: false });

  await sendEmail({
    emailContent: verifyEmailMailgenContent(
      user.username,
      `${req.protocol}://${req.get("host")}/api/v1/verify-email/${unHashedToken}`,
    ),
    email: user.email,
    subject: "Please verify your email",
  });

  const userCreated = await User.findById(user._id).select(
    "-password -refreshToken -isEmailVerified -isEmailVerifiedExpirey -isEmailVerifiedToken",
  );

  if (!userCreated) {
    throw new ApiError(500, "Something went wrong");
  }

  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        "User registered successfully, please verify your email",
        { user: userCreated },
      ),
    );
});

export const userLoginHandler = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email) {
    throw new ApiError(400, "Username and email is required");
  }
  const existingUser = await User.findOne({
    email,
  });
  if (!existingUser) {
    throw new ApiError(400, "User does not exist! Please signup first.");
  }
  const isPasswordValid = existingUser.isPasswordMatched(password);
  if (!isPasswordValid) {
    throw new ApiError(400, "Invalid credentials");
  }

  const { accessToken, refreshToken } = generateAccessAndRefreshToken(
    existingUser._id,
  );

  const loggedInUser = await User.findById(user._id).select(
    "-password -refreshToken -isEmailVerified -isEmailVerifiedExpirey -isEmailVerifiedToken",
  );

  if (!loggedInUser) {
    throw new ApiError(500, "Something went wrong");
  }

  const options = {
    httpOnly: true,
    secure: true,
  };

  return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(
      new ApiResponse(200, "User login successfully.", {
        user: loggedInUser,
        accessToken,
        refreshToken,
      }),
    );
});

export const logoutHandler = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user?._id, {
    $set: {
      refreshToken: "",
    },
  });
  const options = {
    httpOnly: true,
    secure: true,
  };
  return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(200, {}, "User Logout successfully"));
});

export const getCurrenUserHandler = asyncHandler(async (req, res) => {
  return res
    .status(200)
    .json(new ApiResponse(200, { user: req.user }, "Success"));
});

export const verifyEmailHandler = asyncHandler(async (req, res) => {
  const { verificationToken } = req.params;
  if (!verificationToken) {
    throw new ApiError(400, "Verification Token is missing");
  }

  const hashedToken = crypto
    .createHash("sha256")
    .update(verificationToken)
    .digest("hex");

  const user = User.findOne({
    isEmailVerifiedToken: hashedToken,
    isEmailVerifiedExpirey: { $gt: Date.now() },
  });
  if (!user) {
    throw new ApiError(400, "Token is invalid or expired");
  }

  user.isEmailVerifiedToken = undefined;
  user.isEmailVerifiedExpirey = undefined;
  user.isEmailVerified = true;
  await user.save({ validateBeforeSave: false });

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { isEmailVerified: true },
        "Email verfiied Successfully",
      ),
    );
});

export const resendVerificationEmailHandler = asyncHandler(async (req, res) => {
  const user = req.user;
  if (!user) {
    throw new ApiError(404, "User not found");
  }

  if (user.isEmailVerified) {
    throw new ApiError(400, "User is already verified");
  }

  const { unHashedToken, hashedToken, hashedExpiry } =
    user.generateTemporaryToken();
  user.isEmailVerifiedToken = hashedToken;
  user.isEmailVerifiedExpirey = hashedExpiry;

  await user.save({ validateBeforeSave: false });

  await sendEmail({
    emailContent: verifyEmailMailgenContent(
      user.username,
      `${req.protocol}://${req.get("host")}/api/v1/verify-email/${unHashedToken}`,
    ),
    email: user.email,
    subject: "Please verify your email",
  });

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Verfiication Email Sent Successfully"));
});

export const refreshAccessToken = asyncHandler(async (req, res) => {
  const token = req.cookie.refreshToken || req.body.refreshToken;
  if (!token) {
    throw new ApiError(401, "Unauthorized");
  }
  try {
    const decodedToken = await jwt.verify(
      token,
      process.env.REFRESH_TOKEN_SECRET,
    );
    const user = await User.findById(decodedToken?._id);
    if (!user) {
      throw new ApiError(401, "Invalid token");
    }
    if (user.refreshToken !== token) {
      throw new ApiError(401, "Refresh Token has expired");
    }
    const { accessToken, refreshToken } = generateAccessAndRefreshToken(
      user._id,
    );
    const options = {
      httpOnly: true,
      secure: true,
    };
    return res
      .status(200)
      .cookie("accessToken", accessToken, options)
      .cookie("accessToken", accessToken, options)
      .json(
        new ApiResponse(200, "Access Token refreshed", {
          accessToken,
          refreshToken,
        }),
      );
  } catch (error) {
    throw new ApiError(401, "Invalid token");
  }
});

export const forgotPasswordHandler = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  const { unHashedToken, hashedToken, hashedExpiry } =
    user.generateTemporaryToken();
  user.forgotPasswordToken = hashedToken;
  user.forgotPasswordTokenExpirey = hashedExpiry;

  await user.save({ validateBeforeSave: false });

  await sendEmail({
    emailContent: verifyEmailMailgenContent(
      user.username,
      `${req.protocol}://${req.get("host")}/api/v1/reset-password/${unHashedToken}`,
    ),
    email: user.email,
    subject: "Password reset email",
  });

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        {},
        "Password reset email sent. Please check your inbox",
      ),
    );
});

export const resetPasswordHandler = asyncHandler(async (req, res) => {
  const { newPassword } = req.body;
  const { resetPasswordToken } = req.params;
  if (!resetPasswordToken) {
    throw new ApiError(400, "Reset Password Token is missing");
  }
  const hashedToken = crypto
    .createHash("sha256")
    .update(resetPasswordToken)
    .digest("hex");
  const user = await User.findOne({
    forgotPasswordToken: hashedToken,
    forgotPasswordTokenExpirey: { $gt: Date.now() },
  });

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  user.forgotPasswordToken = undefined;
  user.forgotPasswordTokenExpirey = undefined;
  user.password = newPassword;

  await user.save({ validateBeforeSave: false });

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password updated successfully"));
});

export const changePasswordHandler = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;

  const user = await User.findById(req.user?._id);

  if (!user) {
    throw new ApiError(404, "User not found");
  }
  const isOldPasswordValid = user.isPasswordMatched(oldPassword);
  if (!isOldPasswordValid) {
    throw new ApiError(400, "Old Password is invalid");
  }

  user.password = newPassword;

  await user.save({ validateBeforeSave: false });

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password updated successfully"));
});
