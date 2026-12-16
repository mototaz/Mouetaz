export interface CoreStatement {
  bind(...values: (string | number | null)[]): CoreStatement;
  run(): Promise<unknown>;
  all<T>(): Promise<{ results: T[] }>;
}

export interface CoreDatabase {
  prepare(query: string): CoreStatement;
}

export type IdeaStage = "inbox" | "exploring" | "developing" | "parked" | "done";
export type TaskStatus = "todo" | "in_progress" | "blocked" | "done";
export type ProjectStatus = "planned" | "active" | "paused" | "done" | "archived";

export interface IdeaInput {
  title: string;
  bodyMd?: string;
  stage?: IdeaStage;
  priority?: number;
  tags?: string[];
}

export interface GoalInput {
  title: string;
  description?: string;
  targetMetric?: string | null;
  currentValue?: number;
  targetDate?: string | null;
}

export interface ProjectInput {
  title: string;
  summary?: string;
  status?: ProjectStatus;
  links?: string[];
  notesMd?: string;
}

export interface TaskInput {
  title: string;
  notes?: string;
  status?: TaskStatus;
  priority?: number;
  dueAt?: string | null;
  recurrenceRule?: string | null;
  projectId?: string | null;
  goalId?: string | null;
}

function id(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

function text(value: string, field: string, max: number): string {
  if (!value.trim() || value.length > max) throw new RangeError(`Invalid ${field}`);
  return value;
}

function priority(value: number | undefined): number {
  const result = value ?? 0;
  if (!Number.isInteger(result) || result < 0 || result > 3)
    throw new RangeError("Invalid priority");
  return result;
}

function tags(values: string[] | undefined): string {
  const result = values ?? [];
  if (result.length > 30 || result.some((tag) => !tag.trim() || tag.length > 80))
    throw new RangeError("Invalid tags");
  return JSON.stringify(result);
}

export async function createIdea(
  db: CoreDatabase,
  input: IdeaInput,
  now = new Date().toISOString(),
): Promise<string> {
  const itemId = id();
  await db
    .prepare(
      "INSERT INTO ideas (id, title, body_md, stage, priority, tags_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(
      itemId,
      text(input.title, "idea title", 200),
      input.bodyMd ?? "",
      input.stage ?? "inbox",
      priority(input.priority),
      tags(input.tags),
      now,
      now,
    )
    .run();
  return itemId;
}

export async function createGoal(
  db: CoreDatabase,
  input: GoalInput,
  now = new Date().toISOString(),
): Promise<string> {
  const itemId = id();
  const currentValue = input.currentValue ?? 0;
  if (!Number.isFinite(currentValue)) throw new RangeError("Invalid goal value");
  await db
    .prepare(
      "INSERT INTO goals (id, title, description, target_metric, current_value, target_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(
      itemId,
      text(input.title, "goal title", 200),
      input.description ?? "",
      input.targetMetric ?? null,
      currentValue,
      input.targetDate ?? null,
      now,
      now,
    )
    .run();
  return itemId;
}

export async function createProject(
  db: CoreDatabase,
  input: ProjectInput,
  now = new Date().toISOString(),
): Promise<string> {
  const itemId = id();
  await db
    .prepare(
      "INSERT INTO projects (id, title, summary, status, links_json, notes_md, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(
      itemId,
      text(input.title, "project title", 200),
      input.summary ?? "",
      input.status ?? "planned",
      tags(input.links),
      input.notesMd ?? "",
      now,
      now,
    )
    .run();
  return itemId;
}

export async function createTask(
  db: CoreDatabase,
  input: TaskInput,
  now = new Date().toISOString(),
): Promise<string> {
  const itemId = id();
  await db
    .prepare(
      "INSERT INTO tasks (id, title, notes, status, priority, due_at, recurrence_rule, project_id, goal_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(
      itemId,
      text(input.title, "task title", 200),
      input.notes ?? "",
      input.status ?? "todo",
      priority(input.priority),
      input.dueAt ?? null,
      input.recurrenceRule ?? null,
      input.projectId ?? null,
      input.goalId ?? null,
      now,
      now,
    )
    .run();
  return itemId;
}

