import { Server } from "socket.io";
import http from "http";
import express from "express";
import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import {
  registerPresenceHandlers,
  getReceiverSocketId,
  getUserSocketIds,
} from "./presenceHandler.js";
import { registerTypingHandlers } from "./typingHandler.js";
import { registerCallHandlers } from "./callHandler.js";

const app = express();
const server = http.createServer(app);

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

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

const parseCookieToken = (cookieHeader = "") => {
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const [k, ...rest] = part.trim().split("=");
    if (k === "jwt") {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
};

// Authenticate every Socket.IO handshake using JWT cookie or auth.token
io.use(async (socket, next) => {
  try {
    const cookieToken = parseCookieToken(socket.handshake.headers?.cookie);
    const authToken = socket.handshake.auth?.token;
    const token = authToken || cookieToken;

    if (!token) {
      return next(new Error("Authentication required"));
    }

    const decoded = jwt.verify(token, process.env.JWT_TOKEN);
    if (!decoded?.userId) {
      return next(new Error("Invalid authentication token"));
    }

    const user = await User.findById(decoded.userId).select("_id fullname");
    if (!user) {
      return next(new Error("User not found"));
    }

    socket.userId = String(user._id);
    socket.userFullname = user.fullname;
    next();
  } catch (err) {
    next(new Error("Unauthorized socket connection"));
  }
});

io.on("connection", async (socket) => {
  registerTypingHandlers(io, socket);
  registerCallHandlers(io, socket);
  await registerPresenceHandlers(io, socket);
});

export { app, io, server, getReceiverSocketId, getUserSocketIds };
