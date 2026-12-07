import User from "../models/user.model.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const searchUsers = async (req, res) => {
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (query.length < 2 || query.length > 80) {
    return res.status(200).json([]);
  }

  try {
    const expression = new RegExp(escapeRegex(query), "i");
    const users = await User.find({
      _id: { $ne: req.user._id },
      $or: [{ fullname: expression }, { email: expression }],
    })
      .select("_id fullname")
      .limit(20)
      .lean();

    res.status(200).json(users);
  } catch (error) {
    console.log("Error in searchUsers:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};
