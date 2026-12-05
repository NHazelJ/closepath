import { describe, expect, it } from "vitest";

import {
  type AccessSubject,
  decideAccess,
  type Role,
} from "@/lib/domain/access";

const buyer: AccessSubject = { id: "u1", role: "HOMEBUYER" };
const agent: AccessSubject = { id: "u2", role: "AGENT" };
const broker: AccessSubject = { id: "u3", role: "BROKER" };

describe("decideAccess (#11 roles, fails closed)", () => {
  it("#11 a signed-out request is unauthenticated", () => {
    expect(decideAccess(null, ["HOMEBUYER", "AGENT", "BROKER"])).toBe(
      "unauthenticated",
    );
  });

  it("#11 a user whose role is allowed gets in", () => {
    expect(decideAccess(agent, ["AGENT"])).toBe("allow");
    expect(decideAccess(broker, ["AGENT", "BROKER"])).toBe("allow");
    expect(decideAccess(buyer, ["HOMEBUYER"])).toBe("allow");
  });

  it("#11 the wrong role is forbidden", () => {
    expect(decideAccess(buyer, ["AGENT", "BROKER"])).toBe("forbidden");
    expect(decideAccess(agent, ["BROKER"])).toBe("forbidden");
  });

  it("#11 an agent is not a broker, and a broker is not implied by agent", () => {
    expect(decideAccess(agent, ["BROKER"])).toBe("forbidden");
    expect(decideAccess(broker, ["AGENT"])).toBe("forbidden");
  });

  it("#11 an empty allow list lets nobody in", () => {
    expect(decideAccess(broker, [])).toBe("forbidden");
  });

  it("#11 an unknown role value fails closed", () => {
    const forged = { id: "u4", role: "ADMIN" as Role };
    expect(decideAccess(forged, ["AGENT", "BROKER", "HOMEBUYER"])).toBe(
      "forbidden",
    );
  });
});
