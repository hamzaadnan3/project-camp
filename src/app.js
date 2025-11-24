import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

const app = express();

//basic config
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(cookieParser());

//cors config
app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(","),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content_Type", "Authorization"],
  }),
);

//import routes
import healthCheckRoute from "./routes/healthcheck.routes.js";
import userRoute from "./routes/user.route.js";
import cookieParser from "cookie-parser";

app.use("/api/v1/healthcheck", healthCheckRoute);
app.use("/api/v1/auth", userRoute);

app.get("/", (req, res) => {
  res.send("server is running");
});

export default app;
