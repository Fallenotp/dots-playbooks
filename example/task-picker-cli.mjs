import { pickTask } from "./task-picker.mjs";

let result;
try {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 2_000_000) throw new Error("input exceeds limit");
    chunks.push(chunk);
  }
  const raw = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
  result = pickTask(JSON.parse(raw));
} catch {
  result = { mode: "dry-run", reason: "invalid-json-or-too-large", item: null };
}
process.stdout.write(JSON.stringify(result) + "\n");
if (![
  "worker-running", "worker-unknown", "worker-assignment-unresolved",
  "no-eligible-task", "approved-prerequisites-verified",
].includes(result.reason)) process.exitCode = 2;
