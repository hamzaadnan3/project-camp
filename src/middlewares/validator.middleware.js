import { validationResult } from "express-validator";
import { ApiError } from "../utils/api-error.js";

export const validator = (req, res, next) => {
  const error = validationResult();
  if (error.isEmpty()) {
    return next();
  }
  const errors = [];
  error.array().map((err) => errors.push({ [err.path]: err.msg }));
  throw new ApiError(422, "Recieved values are invalid", errors);
};
