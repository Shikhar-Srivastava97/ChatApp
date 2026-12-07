import test from "node:test";
import assert from "node:assert/strict";
import { getDirectRoomName } from "../SocketIO/typingHandler.js";
import { canViewerSeePresence } from "../SocketIO/presenceHandler.js";

test("getDirectRoomName is symmetric regardless of argument order", () => {
  const a = "661a00000000000000000001";
  const b = "661a00000000000000000002";
  assert.equal(getDirectRoomName(a, b), getDirectRoomName(b, a));
  assert.equal(getDirectRoomName(a, b), `conv:${a}:${b}`);
});

test("canViewerSeePresence enforces everyone, contacts, and nobody privacy rules", async () => {
  const userA = {
    _id: "661a00000000000000000001",
    presencePrivacy: "nobody",
    contacts: ["661a00000000000000000002"],
  };
  assert.equal(await canViewerSeePresence(userA, "661a00000000000000000001"), true);
  assert.equal(await canViewerSeePresence(userA, "661a00000000000000000002"), false);

  const userContactsOnly = {
    _id: "661a00000000000000000001",
    presencePrivacy: "contacts",
    contacts: ["661a00000000000000000002"],
  };
  const emptyPartnerSet = new Set();
  assert.equal(
    await canViewerSeePresence(userContactsOnly, "661a00000000000000000002", emptyPartnerSet),
    true
  );
  assert.equal(
    await canViewerSeePresence(userContactsOnly, "661a00000000000000000003", emptyPartnerSet),
    false
  );

  const userEveryone = {
    _id: "661a00000000000000000001",
    presencePrivacy: "everyone",
    contacts: [],
  };
  assert.equal(
    await canViewerSeePresence(userEveryone, "661a00000000000000000003", emptyPartnerSet),
    true
  );
});
