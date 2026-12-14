import test from "node:test";
import assert from "node:assert/strict";
import { requiresRoster, rosterCapability, rosterHeaders } from "./roster.js";

test("idle-based client never advertises ASA roster or downgrades a roster job", () => {
  assert.equal(rosterHeaders()[rosterCapability], undefined);
  for (const payload of [null, undefined, {}, { count: true }])
    assert.equal(requiresRoster(payload), false);
  for (const roster of ["v1", "v2", null, false])
    assert.equal(requiresRoster({ roster }), true);
});
