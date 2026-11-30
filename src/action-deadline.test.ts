import assert from "node:assert/strict";
import test from "node:test";
import { beforeActionDeadline } from "./action-deadline.js";

const now = Date.parse("2026-11-30T04:00:00.000Z");

test("expired and malformed deadlines never dispatch, including exact expiry", async () => {
  let dispatched = 0;
  for (const deadline of [
    new Date(now - 1).toISOString(),
    new Date(now).toISOString(),
    "invalid",
  ]) {
    await assert.rejects(
      beforeActionDeadline(
        deadline,
        async () => {
          dispatched++;
        },
        now,
      ),
      /action_expired/,
    );
  }
  assert.equal(dispatched, 0);
});

test("future and legacy jobs run once and keep their actual eventual result", async () => {
  for (const deadline of [new Date(now + 1).toISOString(), null, undefined]) {
    let complete!: (result: string) => void;
    let dispatched = 0;
    const result = beforeActionDeadline(
      deadline,
      () => {
        dispatched++;
        return new Promise<string>((resolve) => {
          complete = resolve;
        });
      },
      now,
    );
    assert.equal(dispatched, 1);
    complete("actual-result-after-deadline");
    assert.equal(await result, "actual-result-after-deadline");
  }
});
