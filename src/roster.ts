import {
  AsaRconError,
  queryAsaPlayerObservation,
  type AsaRconInput,
} from "./rcon.js";
export const rosterCapability = "x-skeldren-bastion-asa-roster";
export const rosterVersion = "v1";
export type RosterResult = {
  success: true;
  roster: {
    version: typeof rosterVersion;
    quality: "OBSERVED";
    players: { name: string; identifier: string }[];
  };
};

export function rosterHeaders(): Record<string, string> {
  return { [rosterCapability]: rosterVersion };
}

// A roster job must never fall back to the legacy count-only response.
export function requiresRoster(payload: unknown) {
  if (!payload || typeof payload !== "object" || !("roster" in payload))
    return false;
  const { roster } = payload;
  if (
    !roster ||
    typeof roster !== "object" ||
    !("version" in roster) ||
    roster.version !== rosterVersion ||
    Object.keys(roster).length !== 1 ||
    Object.keys(payload).length !== 1
  )
    throw new Error("unsupported_action");
  return true;
}

export async function observeRoster(
  input: AsaRconInput,
): Promise<RosterResult> {
  const body = await queryAsaPlayerObservation(input);
  // Match Direct's ASA wire grammar. An empty marker cannot establish zero.
  if (!body.startsWith("\n") || !body.endsWith(" \n "))
    throw new AsaRconError("invalid_response");
  const players = body
    .slice(1, -3)
    .split("\n")
    .map((line, index, rows) => {
      const match = /^(\d+)\. ([^,\p{Cc}]+), ([a-z0-9]{32})$/u.exec(line);
      if (
        !match ||
        match[1] !== String(index) ||
        !match[2].trim() ||
        (index !== rows.length - 1 && !/^[0-9a-f]{32}$/.test(match[3]))
      )
        throw new AsaRconError("invalid_response");
      return { name: match[2], identifier: match[3] };
    });
  return {
    success: true,
    roster: { version: rosterVersion, quality: "OBSERVED", players },
  };
}
