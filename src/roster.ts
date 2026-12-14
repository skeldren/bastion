// The current ASA transport can settle on idle. Never advertise v1 from it.
export const rosterCapability = "x-skeldren-bastion-asa-roster";
export const rosterVersion = "v1";
export type RosterResult = {
  success: true;
  roster: {
    version: typeof rosterVersion;
    players: { name: string; identifier: string }[];
  };
};

export function rosterHeaders(): Record<string, string> {
  return {};
}

// A roster job must never fall back to the legacy count-only response.
export function requiresRoster(payload: unknown) {
  return typeof payload === "object" && payload !== null && "roster" in payload;
}
