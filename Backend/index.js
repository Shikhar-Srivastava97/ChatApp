import express from "express";
import dotenv from "dotenv";
import mongoose from "mongoose";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";
import { fileURLToPath } from "url";

import userRoute from "./routes/user.route.js";
import usersRoute from "./routes/users.route.js";
import contactRoute from "./routes/contact.route.js";
import messageRoute from "./routes/message.route.js";
import presenceRoute from "./routes/presence.route.js";
import e2eeRoute from "./routes/e2ee.route.js";
import callRoute from "./routes/call.route.js";
import { app, server } from "./SocketIO/server.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const allowedOrigins = [
  ...new Set([
    "http://localhost:3001",
    "http://127.0.0.1:3001",
    "http://localhost:3002",
    "http://127.0.0.1:3002",
    "http://localhost:3003",
    "http://127.0.0.1:3003",
    ...envOrigins,
  ]),
];

// Trust reverse proxy headers (Render, Railway, Vercel/Nginx) for secure cookies
app.set("trust proxy", 1);

// middleware
app.use(express.json({ limit: "256kb" }));
app.use(cookieParser());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

const PORT = process.env.PORT || 4002;
const URI = process.env.MONGODB_URI;

if (!URI) {
  console.warn("Warning: MONGODB_URI is not set in .env");
} else {
  mongoose
    .connect(URI)
    .then(() => console.log("Connected to MongoDB"))
    .catch((error) => console.log("MongoDB connection error:", error.message));
}

// routes
app.use("/api/user", userRoute);
app.use("/api/users", usersRoute);
app.use("/api/contacts", contactRoute);
app.use("/api/message", messageRoute);
app.use("/api/presence", presenceRoute);
app.use("/api/e2ee", e2eeRoute);
app.use("/api/calls", callRoute);

// Optional: serve Frontend build from the same Express server when SERVE_FRONTEND=true
if (process.env.SERVE_FRONTEND === "true") {
  const distPath = path.resolve(__dirname, "../Frontend/dist");
  app.use(express.static(distPath));
  app.get("*", (req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}

server.listen(PORT, () => {
  console.log(`Server is Running on port ${PORT}`);
});
