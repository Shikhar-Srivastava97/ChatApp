import mongoose from "mongoose";
import User from "./user.model.js";

const contactSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: User,
      required: true,
    },
    contactUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: User,
      required: true,
    },
  },
  { timestamps: true }
);

contactSchema.index({ ownerId: 1, contactUserId: 1 }, { unique: true });
contactSchema.index({ ownerId: 1, createdAt: -1 });

const Contact = mongoose.model("Contact", contactSchema);
export default Contact;
