import { describe, expect, it } from "vitest";
import { isCeremonyPurpose } from "../apps/dash/src/webauthn-auth.js";

describe("WebAuthn ceremony policy", () => {
  it("allows only the supported ceremony purposes", () => {
    expect(isCeremonyPurpose("registration")).toBe(true);
    expect(isCeremonyPurpose("authentication")).toBe(true);
    expect(isCeremonyPurpose("step_up")).toBe(true);
    expect(isCeremonyPurpose("recovery")).toBe(false);
    expect(isCeremonyPurpose("admin")).toBe(false);
  });
});

