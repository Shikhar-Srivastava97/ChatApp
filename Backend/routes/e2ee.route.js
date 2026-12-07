import express from "express";
import secureRoute from "../middleware/secureRoute.js";
import {
  registerKeys,
  uploadOneTimePreKeys,
  rotateSignedPreKey,
  getKeyBundle,
  getUserDevices,
  getOwnKeyCount,
} from "../controller/e2ee.controller.js";

const router = express.Router();

router.post("/keys/register", secureRoute, registerKeys);
router.post("/keys/prekeys", secureRoute, uploadOneTimePreKeys);
router.put("/keys/signed-prekey", secureRoute, rotateSignedPreKey);
router.get("/keys/count", secureRoute, getOwnKeyCount);
router.get("/keys/bundle/:userId", secureRoute, getKeyBundle);
router.get("/devices/:userId", secureRoute, getUserDevices);

export default router;
