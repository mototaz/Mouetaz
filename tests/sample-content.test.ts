import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("sample content safety", () => {
  it("labels fictional content as sample data", () => {
    const sample = JSON.parse(readFileSync("tests/fixtures/sample-content.json", "utf8")) as {
      notice: string;
      person: { name: string };
    };
    expect(sample.notice).toContain("SAMPLE CONTENT");
    expect(sample.person.name).toBe("Alex Example");
  });
});
