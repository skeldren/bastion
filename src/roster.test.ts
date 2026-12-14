import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import {
  observeRoster,
  requiresRoster,
  rosterCapability,
  rosterHeaders,
} from "./roster.js";
import { asaRconPacketFixture } from "./rcon.js";

test("advertises only the supported contract and rejects any downgrade", () => {
  assert.equal(rosterHeaders()[rosterCapability], "v1");
  assert.equal(requiresRoster({ roster: { version: "v1" } }), true);
  for (const payload of [null, undefined, {}, { count: true }])
    assert.equal(requiresRoster(payload), false);
  for (const roster of [
    "v1",
    "v2",
    null,
    false,
    { version: "v2" },
    { version: "v1", extra: true },
  ])
    assert.throws(() => requiresRoster({ roster }), /unsupported_action/);
});

const { encodePacket, parsePackets } = asaRconPacketFixture;
const identifier = "a".repeat(32);
const body = "\n0. Über, " + identifier + " \n ";
const frame = (text: string) => encodePacket(2, 0, text);

async function observe(parts: Buffer[], timeoutMs = 1000) {
  const commands: string[] = [];
  const server = createServer((socket) => {
    let buffer = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      const parsed = parsePackets(Buffer.concat([buffer, chunk]));
      buffer = parsed.rest;
      for (const packet of parsed.packets) {
        if (packet.type === 3) socket.write(encodePacket(1, 2, ""));
        else {
          commands.push(packet.body.toString());
          socket.write(parts[0]);
          if (parts[1]) setTimeout(() => socket.write(parts[1]), 20);
        }
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert(address && typeof address === "object");
  try {
    return await observeRoster({
      address: "127.0.0.1",
      port: address.port,
      password: "fixture",
      timeoutMs,
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    assert.deepEqual(commands, ["ListPlayers"]);
  }
}

test("v1 reassembles UTF-8 before parsing and returns only observed rows", async () => {
  const first = frame("\n0. x"),
    last = frame("xber, " + identifier + " \n ");
  first[16] = 0xc3;
  last[12] = 0x9c;
  assert.deepEqual(await observe([first, last]), {
    success: true,
    roster: {
      version: "v1",
      quality: "OBSERVED",
      players: [{ name: "Über", identifier }],
    },
  });
});

test("empty, malformed, out-of-order and incomplete input cannot produce observations", async () => {
  const bad = frame(body);
  bad[16] = 0xff;
  await Promise.all(
    [
      [bad],
      [frame("No Players Connected \n ")],
      [frame(body.slice(0, -1))],
      [frame(body), encodePacket(3, 0, "")],
      [frame(body), encodePacket(2, 2, "")],
      [frame(body), Buffer.from([10, 0])],
      [frame("x".repeat(256 * 1024)).subarray(0, 4)],
    ].map((parts) =>
      assert.rejects(observe(parts, 650), /invalid_response|timeout/),
    ),
  );
});
