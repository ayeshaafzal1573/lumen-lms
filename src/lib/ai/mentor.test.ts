/*
 * Agent tests. They use a scripted model and a fake data layer, so no network, no API key and
 * no database are needed — the loop, tool scoping and output validation are exercised directly.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { AssistantTurn, ChatModel, ModelMessage, ToolDefinition } from "./provider";
import { AiOutputError, parseMentorOutput, runMentor, type MentorContext } from "./mentor";
import { executeTool, type StudentData } from "./tools";

class ScriptedModel implements ChatModel {
  calls: { messages: ModelMessage[]; tools: ToolDefinition[] }[] = [];
  private queue: AssistantTurn[];
  constructor(turns: AssistantTurn[]) {
    this.queue = [...turns];
  }
  async complete(messages: ModelMessage[], tools: ToolDefinition[]): Promise<AssistantTurn> {
    this.calls.push({ messages: [...messages], tools });
    const next = this.queue.shift();
    if (!next) throw new Error("Scripted model ran out of turns");
    return next;
  }
}

const VALID_ANSWER = JSON.stringify({
  answer: "Spend 25 minutes on SQL joins, then submit the lab.",
  weak_topics: [{ topic: "SQL joins", reason: "Your join quiz score was 45%." }],
  study_plan: {
    title: "Today: joins and the lab",
    summary: "Two short blocks.",
    tasks: [
      { title: "Read the joins lesson", detail: "", duration_minutes: 20 },
      { title: "Start the lab", detail: "Question 1 and 2", duration_minutes: 25 },
    ],
  },
  limitations: [],
});

function makeData() {
  const calls: { method: string; userId: string; extra?: unknown }[] = [];
  const data: StudentData = {
    async progress(userId, courseId) {
      calls.push({ method: "progress", userId, extra: courseId });
      return [
        {
          courseId: "c1",
          courseTitle: "Databases",
          courseSlug: "databases",
          lessonPct: 40,
          lessonsDone: 4,
          lessonsTotal: 10,
          completed: false,
          nextLesson: { id: "l5", title: "Joins in depth", moduleTitle: "Querying" },
        },
      ];
    },
    async grades(userId) {
      calls.push({ method: "grades", userId });
      return [
        {
          courseId: "c1",
          courseTitle: "Databases",
          average: 45,
          gradedItems: 2,
          ungradedSubmissions: 0,
          lowest: [{ title: "Joins quiz", kind: "quiz", score: 45, max: 100 }],
        },
      ];
    },
    async pendingWork(userId, days) {
      calls.push({ method: "pendingWork", userId, extra: days });
      return [
        {
          id: "a1",
          kind: "assignment",
          title: "Lab 2",
          courseTitle: "Databases",
          courseSlug: "databases",
          dueAt: "2026-12-05T10:00:00.000Z",
          overdue: false,
          points: 100,
          href: "/learn/databases/assignments/a1",
        },
      ];
    },
    async searchContent(userId, query) {
      calls.push({ method: "searchContent", userId, extra: query });
      return [
        {
          lessonId: "l5",
          lessonTitle: "Joins in depth",
          moduleTitle: "Querying",
          courseTitle: "Databases",
          courseSlug: "databases",
          excerpt: "An INNER JOIN returns rows that match in both tables…",
          href: "/learn/databases/lessons/l5",
        },
      ];
    },
  };
  return { data, calls };
}

function context(overrides: Partial<MentorContext> = {}): MentorContext {
  const { data } = makeData();
  return {
    userId: "student-1",
    userName: "Sara Ahmed",
    locale: "en",
    request: { message: "What should I study today?" },
    data,
    model: new ScriptedModel([]),
    now: new Date("2026-12-04T09:00:00.000Z"),
    maxSteps: 5,
    ...overrides,
  };
}

function toolTurn(...calls: { name: string; args: unknown }[]): AssistantTurn {
  return {
    content: null,
    toolCalls: calls.map((call, index) => ({ id: `call_${index}`, name: call.name, arguments: JSON.stringify(call.args) })),
  };
}

test("uses the tools the model selects and returns the structured answer", async () => {
  const { data, calls } = makeData();
  const model = new ScriptedModel([toolTurn({ name: "get_student_grades", args: {} }), { content: VALID_ANSWER, toolCalls: [] }]);

  const answer = await runMentor(context({ data, model }));

  assert.deepEqual(calls.map((call) => call.method), ["grades"]);
  assert.equal(calls[0]!.userId, "student-1");
  assert.equal(answer.answer.startsWith("Spend 25 minutes"), true);
  assert.equal(answer.plan?.tasks.length, 2);
  assert.equal(answer.plan?.tasks[0]?.minutes, 20);
  assert.deepEqual(answer.weakTopics, [{ topic: "SQL joins", reason: "Your join quiz score was 45%." }]);
  assert.deepEqual(answer.toolCalls, ["get_student_grades"]);
});

test("attaches sources from real retrieval results only", async () => {
  const { data } = makeData();
  const model = new ScriptedModel([
    toolTurn({ name: "search_course_content", args: { query: "joins" } }),
    { content: VALID_ANSWER, toolCalls: [] },
  ]);

  const answer = await runMentor(context({ data, model }));

  assert.equal(answer.sources.length, 1);
  assert.equal(answer.sources[0]?.href, "/learn/databases/lessons/l5");
});

test("rejects a student id smuggled into tool arguments and never reads another learner", async () => {
  const { data, calls } = makeData();
  const model = new ScriptedModel([
    toolTurn({ name: "get_student_progress", args: { student_id: "student-2" } }),
    { content: VALID_ANSWER, toolCalls: [] },
  ]);

  await runMentor(context({ data, model }));

  assert.deepEqual(calls, [], "the data layer must not be reached with foreign arguments");
  const toolMessage = model.calls[1]?.messages.find((message) => message.role === "tool");
  assert.ok(toolMessage && toolMessage.role === "tool");
  assert.match(toolMessage.content, /Invalid arguments/);
});

test("rejects an unknown tool instead of guessing", async () => {
  const { data } = makeData();
  const outcome = await executeTool("run_sql", "{}", { userId: "student-1", data });
  assert.equal(outcome.ok, false);
});

test("bounds the number of tool executions", async () => {
  const { data, calls } = makeData();
  const many = toolTurn(
    ...Array.from({ length: 9 }, () => ({ name: "get_student_progress", args: {} })),
  );
  const model = new ScriptedModel([many, { content: VALID_ANSWER, toolCalls: [] }]);

  await runMentor(context({ data, model }));

  assert.equal(calls.length, 6, "the tool budget is six calls");
});

test("retries once when the model wraps its JSON in a fence", async () => {
  const model = new ScriptedModel([{ content: "```json\n" + VALID_ANSWER + "\n```", toolCalls: [] }]);
  const answer = await runMentor(context({ model }));
  assert.equal(answer.plan?.title, "Today: joins and the lab");
});

test("fails loudly when the model never returns valid JSON", async () => {
  const model = new ScriptedModel([
    { content: "I think you should study joins.", toolCalls: [] },
    { content: "Sorry, no JSON here.", toolCalls: [] },
  ]);
  await assert.rejects(() => runMentor(context({ model })), AiOutputError);
});

test("rejects an unusable plan shape", () => {
  const tooMany = JSON.parse(VALID_ANSWER) as { study_plan: { tasks: unknown[] } };
  tooMany.study_plan.tasks = Array.from({ length: 7 }, () => ({ title: "Task", detail: "", duration_minutes: 15 }));
  assert.equal(parseMentorOutput(JSON.stringify(tooMany)), null);
});

test("tells the model who is signed in and which language to answer in", async () => {
  const model = new ScriptedModel([{ content: VALID_ANSWER, toolCalls: [] }]);
  await runMentor(context({ model, locale: "ur" }));
  const system = model.calls[0]?.messages[0];
  assert.ok(system && system.role === "system");
  assert.match(system.content, /Sara Ahmed/);
  assert.match(system.content, /Urdu/);
});
