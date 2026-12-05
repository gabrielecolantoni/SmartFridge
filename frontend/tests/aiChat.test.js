import test from "node:test";
import assert from "node:assert/strict";
import { buildChatHistory, readChatStream } from "../src/services/aiChat.js";

function turn(question, answer, status = "complete") {
  return [{ role: "user", content: question }, { role: "assistant", content: answer, status }];
}
function stream(parts) {
  return new ReadableStream({
    start(controller) {
      for (const part of parts) controller.enqueue(typeof part === "string" ? new TextEncoder().encode(part) : part);
      controller.close();
    }
  });
}
test("history includes recent complete pairs only", () => {
  const messages = [...turn("a", "b"), ...turn("c", "partial", "stopped"), ...turn("d", "e")];
  assert.deepEqual(buildChatHistory(messages, "next"), [
    { role: "user", content: "a" }, { role: "assistant", content: "b" },
    { role: "user", content: "d" }, { role: "assistant", content: "e" }
  ]);
});
test("history respects individual and total limits", () => {
  const messages = [...turn("a", "b"), ...turn("x".repeat(1500), "y".repeat(1800))];
  const next = "z".repeat(1500);
  const history = buildChatHistory(messages, next);
  assert.equal(history.length, 2);
  assert.ok(history.every(m => m.content.length <= 1500));
  assert.ok(history.reduce((n, m) => n + m.content.length, next.length) <= 3500);
});
test("history uses no more than six messages", () => {
  const messages = Array.from({ length: 5 }, (_, i) => turn(String(i), "answer")).flat();
  assert.equal(buildChatHistory(messages, "next").length, 6);
  assert.equal(buildChatHistory(messages, "next")[0].content, "2");
});
test("stream handles UTF-8 fragments and multiple events per chunk", async () => {
  const bytes = new TextEncoder().encode('{"type":"delta","content":"è"}\n{"type":"delta","content":" ok"}\n{"type":"done"}');
  const split = bytes.indexOf(195) + 1;
  const events = [];
  await readChatStream(stream([bytes.slice(0, split), bytes.slice(split, split+4), bytes.slice(split+4)]), e => events.push(e));
  assert.equal(events.slice(0,2).map(e => e.content).join(""), "è ok");
  assert.equal(events.at(-1).type, "done");
});
test("stream exposes busy error and rejects incomplete/malformed streams", async () => {
  await assert.rejects(readChatStream(stream(['{"type":"error","code":"busy","message":"Occupato"}\n']), () => {}), { message: "Occupato", code: "busy" });
  await assert.rejects(readChatStream(stream(['{"type":"delta","content":"partial"}\n']), () => {}), /interrotta/);
  await assert.rejects(readChatStream(stream(['oops\n']), () => {}), /non valida/);
});
