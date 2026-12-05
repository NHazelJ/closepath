import { describe, expect, it } from "vitest";

import {
  type AccessSubject,
  decideAccess,
  type Role,
} from "@/lib/domain/access";

const buyer: AccessSubject = { id: "u1", role: "HOMEBUYER" };
const agent: AccessSubject = { id: "u2", role: "AGENT" };

describe("decideAccess (#11 roles, fails closed)", () => {
  it("#11 a signed-out request is unauthenticated", () => {
    expect(decideAccess(null, ["HOMEBUYER", "AGENT", "BROKER"])).toBe(
      "unauthenticated",
    );
  });

  it("#11 an allowed role gets in and any other role is forbidden", () => {
    expect(decideAccess(agent, ["AGENT", "BROKER"])).toBe("allow");
    expect(decideAccess(buyer, ["AGENT", "BROKER"])).toBe("forbidden");
  });

  it("#11 an empty allow list or an unknown role fails closed", () => {
    expect(decideAccess(agent, [])).toBe("forbidden");
    const forged = { id: "u3", role: "ADMIN" as Role };
    expect(decideAccess(forged, ["HOMEBUYER", "AGENT", "BROKER"])).toBe(
      "forbidden",
    );
  });
});
