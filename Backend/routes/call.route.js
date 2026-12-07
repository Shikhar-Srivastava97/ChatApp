import express from "express";
import secureRoute from "../middleware/secureRoute.js";
import { getIceServers } from "../controller/call.controller.js";

const router = express.Router();

router.get("/ice-servers", secureRoute, getIceServers);

export default router;
