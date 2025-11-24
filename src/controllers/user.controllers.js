import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import { User } from "../models/user.models.js";
import { sendEmail, verifyEmailMailgenContent } from "../utils/mail.js";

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
    User.generateTemporaryToken();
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
