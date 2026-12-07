import test from "node:test";
import assert from "node:assert/strict";
import { getDirectRoomName } from "../SocketIO/typingHandler.js";
import { canViewerSeePresence } from "../SocketIO/presenceHandler.js";
import { getIceServers } from "../controller/call.controller.js";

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

test("getIceServers returns STUN defaults and optional TURN from env", () => {
  const prevUrl = process.env.TURN_URL;
  const prevUser = process.env.TURN_USERNAME;
  const prevCred = process.env.TURN_CREDENTIAL;

  delete process.env.TURN_URL;
  let captured = null;
  const res = {
    status(code) {
      assert.equal(code, 200);
      return {
        json(payload) {
          captured = payload;
        },
      };
    },
  };

  getIceServers({}, res);
  assert.ok(Array.isArray(captured.iceServers));
  assert.equal(captured.iceServers.length, 2);

  process.env.TURN_URL = "turn:turn.example.com:3478";
  process.env.TURN_USERNAME = "alice";
  process.env.TURN_CREDENTIAL = "secret";
  getIceServers({}, res);
  assert.equal(captured.iceServers.length, 3);
  assert.equal(captured.iceServers[2].urls, "turn:turn.example.com:3478");
  assert.equal(captured.iceServers[2].username, "alice");

  if (prevUrl === undefined) delete process.env.TURN_URL;
  else process.env.TURN_URL = prevUrl;
  if (prevUser === undefined) delete process.env.TURN_USERNAME;
  else process.env.TURN_USERNAME = prevUser;
  if (prevCred === undefined) delete process.env.TURN_CREDENTIAL;
  else process.env.TURN_CREDENTIAL = prevCred;
});
