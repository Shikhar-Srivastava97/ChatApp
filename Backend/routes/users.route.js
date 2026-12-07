import express from "express";
import { searchUsers } from "../controller/search.controller.js";
import secureRoute from "../middleware/secureRoute.js";

const router = express.Router();

router.get("/search", secureRoute, searchUsers);

export default router;
