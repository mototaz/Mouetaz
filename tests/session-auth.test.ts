import { describe, expect, it } from "vitest";
import { authenticateOwnerSession } from "../apps/dash/src/session-auth.js";

describe("owner session cookie authentication", () => {
  it("rejects missing, malformed and unrelated cookies before touching D1", async () => {
    const db = {
      prepare: () => {
        throw new Error("D1 should not be called");
      },
    };
    expect(await authenticateOwnerSession(new Request("https://dash.example.test"), db)).toBeNull();
    expect(
      await authenticateOwnerSession(
        new Request("https://dash.example.test", { headers: { cookie: "__Host-mz_s=bad" } }),
        db,
      ),
    ).toBeNull();
    expect(
      await authenticateOwnerSession(
        new Request("https://dash.example.test", { headers: { cookie: "other=value" } }),
        db,
      ),
    ).toBeNull();
  });
});

