import { Router } from "express";
import { healthCheckHanlder } from "../controllers/healthcheck.controllers";

const router = Router();
router.get("/", healthCheckHanlder);

export default router;
