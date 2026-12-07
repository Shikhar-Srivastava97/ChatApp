import User from "../models/user.model.js";
import { io } from "../SocketIO/server.js";
import {
  buildPresenceSnapshotForViewer,
  broadcastPresenceForUser,
} from "../SocketIO/presenceHandler.js";

export const getPresenceSnapshot = async (req, res) => {
  try {
    const { snapshot } = await buildPresenceSnapshotForViewer(req.user._id);
    res.status(200).json({ presence: snapshot });
  } catch (error) {
    console.log("Error in getPresenceSnapshot:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const getPresenceSettings = async (req, res) => {
  try {
    res.status(200).json({
      presencePrivacy: req.user.presencePrivacy || "everyone",
    });
  } catch (error) {
    console.log("Error in getPresenceSettings:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const updatePresenceSettings = async (req, res) => {
  try {
    const { presencePrivacy } = req.body;
    const allowed = ["everyone", "contacts", "nobody"];
    if (!allowed.includes(presencePrivacy)) {
      return res.status(400).json({
        error: "presencePrivacy must be 'everyone', 'contacts', or 'nobody'",
      });
    }

    await User.findByIdAndUpdate(req.user._id, { presencePrivacy });
    await broadcastPresenceForUser(io, req.user._id, "presenceUpdate");

    res.status(200).json({ presencePrivacy });
  } catch (error) {
    console.log("Error in updatePresenceSettings:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};
