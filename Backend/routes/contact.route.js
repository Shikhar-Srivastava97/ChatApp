import express from "express";
import {
  addContact,
  getContacts,
  removeContact,
} from "../controller/contact.controller.js";
import secureRoute from "../middleware/secureRoute.js";

const router = express.Router();

router.get("/", secureRoute, getContacts);
router.post("/", secureRoute, addContact);
router.delete("/:contactId", secureRoute, removeContact);

export default router;
