import { describe, expect, it } from "vitest";
import { createIdea, createTask, type CoreDatabase } from "../packages/db/src/dashboard-core.js";

class FakeDb implements CoreDatabase {
  calls: Array<{ query: string; values: (string | number | null)[] }> = [];
  prepare(query: string) {
    const call = { query, values: [] as (string | number | null)[] };
    this.calls.push(call);
    return {
      bind: (...values: (string | number | null)[]) => {
        call.values = values;
        return {
          bind: (...next: (string | number | null)[]) => {
            call.values = next;
            return this.prepare(query);
          },
          run: async () => undefined,
          all: async <T>() => ({ results: [] as T[] }),
        };
      },
      run: async () => undefined,
      all: async <T>() => ({ results: [] as T[] }),
    };
  }
}

describe("dashboard core data services", () => {
  it("validates titles and parameterizes idea storage", async () => {
    const db = new FakeDb();
    const ideaId = await createIdea(db, { title: "Capture", bodyMd: "note", tags: ["sample"] });
    expect(ideaId).toMatch(/^[A-Za-z0-9_-]{22}$/u);
    expect(db.calls[0]?.query).toContain("INSERT INTO ideas");
    expect(db.calls[0]?.values).toContain("Capture");
    await expect(createIdea(db, { title: " " })).rejects.toThrow("Invalid idea title");
  });

  it("rejects invalid priorities before writing tasks", async () => {
    const db = new FakeDb();
    await expect(createTask(db, { title: "Task", priority: 9 })).rejects.toThrow(
      "Invalid priority",
    );
    expect(db.calls).toHaveLength(0);
  });
});

