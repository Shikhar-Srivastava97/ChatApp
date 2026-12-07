import express from "express";
import secureRoute from "../middleware/secureRoute.js";
import {
  getPresenceSnapshot,
  getPresenceSettings,
  updatePresenceSettings,
} from "../controller/presence.controller.js";

const router = express.Router();

router.get("/", secureRoute, getPresenceSnapshot);
router.get("/settings", secureRoute, getPresenceSettings);
router.patch("/settings", secureRoute, updatePresenceSettings);

export default router;
