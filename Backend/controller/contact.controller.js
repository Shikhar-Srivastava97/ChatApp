import mongoose from "mongoose";
import Contact from "../models/contact.model.js";
import User from "../models/user.model.js";

const isObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

export const getContacts = async (req, res) => {
  try {
    const contacts = await Contact.find({ ownerId: req.user._id })
      .sort({ createdAt: -1 })
      .populate("contactUserId", "_id fullname createdAt")
      .lean();

    res.status(200).json(
      contacts
        .filter((contact) => contact.contactUserId)
        .map((contact) => ({
          ...contact.contactUserId,
          contactId: contact._id,
        }))
    );
  } catch (error) {
    console.log("Error in getContacts:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const addContact = async (req, res) => {
  const { contactUserId } = req.body || {};
  if (!isObjectId(contactUserId) || !mongoose.Types.ObjectId.isValid(contactUserId)) {
    return res.status(400).json({ error: "A valid contact user ID is required" });
  }
  if (String(req.user._id) === contactUserId) {
    return res.status(400).json({ error: "You cannot add yourself as a contact" });
  }

  try {
    const contactUser = await User.findById(contactUserId).select("_id fullname createdAt");
    if (!contactUser) {
      return res.status(404).json({ error: "User not found" });
    }

    const contact = await Contact.create({
      ownerId: req.user._id,
      contactUserId: contactUser._id,
    });

    res.status(201).json({
      ...contactUser.toObject(),
      contactId: contact._id,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: "Contact already exists" });
    }
    console.log("Error in addContact:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const removeContact = async (req, res) => {
  const { contactId } = req.params;
  if (!isObjectId(contactId) || !mongoose.Types.ObjectId.isValid(contactId)) {
    return res.status(400).json({ error: "A valid contact ID is required" });
  }

  try {
    const contact = await Contact.findOneAndDelete({
      _id: contactId,
      ownerId: req.user._id,
    });
    if (!contact) {
      return res.status(404).json({ error: "Contact not found" });
    }
    res.status(200).json({ message: "Contact removed successfully" });
  } catch (error) {
    console.log("Error in removeContact:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};
