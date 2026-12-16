import { describe, expect, it, vi } from "vitest";
import { sendOwnerAlert } from "../apps/dash/src/alerts.js";

describe("owner-only alerts", () => {
  it("sends only to the configured owner", async () => {
    const send = vi.fn(async () => undefined);
    const env = { OWNER_EMAIL: "owner@example.test", ALERT_SENDER: { send } };
    await expect(
      sendOwnerAlert(env, { subject: "Security event", text: "Passkey used" }),
    ).resolves.toBe(true);
    expect(send).toHaveBeenCalledWith({
      to: "owner@example.test",
      subject: "Security event",
      text: "Passkey used",
    });
    await expect(
      sendOwnerAlert(
        env,
        { subject: "Security event", text: "Passkey used" },
        "other@example.test",
      ),
    ).resolves.toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("fails closed without a sender or with invalid message sizes", async () => {
    await expect(
      sendOwnerAlert({ OWNER_EMAIL: "owner@example.test" }, { subject: "x", text: "y" }),
    ).resolves.toBe(false);
    await expect(
      sendOwnerAlert(
        { OWNER_EMAIL: "owner@example.test", ALERT_SENDER: { send: async () => undefined } },
        { subject: "", text: "message" },
      ),
    ).resolves.toBe(false);
  });
});

