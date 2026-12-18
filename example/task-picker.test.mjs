import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { pickTask } from "./task-picker.mjs";

const PLAN = "a".repeat(40), REV = "b".repeat(40), PIN = "c".repeat(40);
const nowMs = Date.parse("2026-01-02T12:00:00.000Z");
const iso = (time) => new Date(time).toISOString();
const task = (id, priority, requires = [], extra = {}) => ({ id, priority, requires, revision: REV, lane: "apple", ...extra });
const state = (id, status = "queued", extra = {}) => ({ id, revision: REV, status, permissionApproved: true, ...extra });
const proof = { verified: true, receiptId: "receipt-1", taskRevision: REV };
function data() {
  const tasks = [task("base", 5), task("b", 1, ["base"]), task("a", 1, ["base"]), task("other", 0, [], { lane: "android" })];
  return {
    approvedPlanRevision: PLAN, plan: { project: "example", revision: PLAN, tasks },
    snapshot: {
      project: "example", planRevision: PLAN, observedAt: iso(nowMs - 2000),
      worker: { id: "worker-a", lane: "apple", state: "stopped", checkpoint: PIN },
      states: [state("base", "done", { evidence: proof }), state("b"), state("a"), state("other")],
      attempts: [],
    },
  };
}
function run(edit = () => {}) {
  const q = data();
  edit(q);
  const copy = structuredClone(q);
  const r = pickTask(q, { nowMs });
  assert.deepEqual(q, copy, "selector must not mutate the snapshot");
  return r;
}
const why = (edit, reason) => assert.deepEqual(run(edit), {mode:"dry-run", reason, item:null});
const target = (edit, id) => assert.equal(run(edit).item?.taskId, id);
test("same inputs select one exact stable task, not the other lane", () => {
  const r = run();
  assert.deepEqual(r, run(x=>x.plan.tasks.reverse()));
  assert.deepEqual(r.item, {projectId:"example", planRevision:PLAN, taskId:"a", taskRevision:REV, workerId:"worker-a", laneId:"apple", checkpoint:PIN});
});
test("priority beats task ID", () => target(x=>x.plan.tasks[1].priority=0, "b"));
test("dependencies require independent evidence, not merely done state", () =>
  why(x=>delete x.snapshot.states[0].evidence, "no-eligible-task"));
test("verified proof for earlier revision never satisfies dependency", () =>
  why(x=>x.snapshot.states[0].evidence={...proof,taskRevision:PIN}, "no-eligible-task"));
test("an unsettled assignment also prevents treating its task as finished", () =>
  why(x=>x.snapshot.attempts.push({id:"dispatch-1",taskId:"base",workerId:"another",state:"confirmed"}),"no-eligible-task"));
test("blocked and unauthorized task are both skipped", () => {
  target(x=>x.snapshot.states[2].status="blocked","b");
  target(x=>x.snapshot.states[2].permissionApproved=false,"b");
  why(x=>{ x.snapshot.states[1].permissionApproved=false; x.snapshot.states[2].status="blocked"; },"no-eligible-task");
});
test("unchanged blocker is skipped; changed evidence may make a queued task eligible", () => {
  target(x=>x.snapshot.states[2].blocker={recordedKey:"old",currentKey:"old"}, "b");
  target(x=>x.snapshot.states[2].blocker={recordedKey:"old",currentKey:"new"}, "a");
});
test("only a ready task for this exact worker can be chosen", () =>
  target(x=>x.plan.tasks[2].workerId="worker-b", "b"));
test("active or uncertain workers are never assigned", () => {
  why(x=>x.snapshot.worker.state="running","worker-running");
  why(x=>x.snapshot.worker.state="unknown","worker-unknown");
});
test("prepared, unknown, confirmed and running attempts all prevent redispatch", () => {
  for (const state of ["prepared","unknown","confirmed","running"]) {
    why(x=>x.snapshot.attempts.push({id:"dispatch-1",taskId:"a",workerId:"worker-a",state}),"worker-assignment-unresolved");
  }
});
test("an accepted action whose acknowledgement is lost stays held even when worker appears stopped", () => {
  const x=data(), attempts=x.snapshot.attempts, worker=x.snapshot.worker;
  assert.equal(pickTask(x,{nowMs}).item.taskId,"a");
  attempts.push({id:"first",taskId:"a",workerId:worker.id,state:"unknown"});
  // Re-reading a generic stopped snapshot after the caller lost the reply is not a rejection.
  assert.equal(pickTask(x,{nowMs}).reason,"worker-assignment-unresolved");
  assert.equal(pickTask(x,{nowMs}).reason,"worker-assignment-unresolved");
  attempts[0].state="closed";
  x.snapshot.states.find(s=>s.id==="a").status="review";
  assert.equal(pickTask(x,{nowMs}).item.taskId,"b");
});
test("task held by a different worker is skipped", () =>
  target(x=>x.snapshot.attempts.push({id:"r",taskId:"a",workerId:"worker-b",state:"prepared"}), "b"));
test("blocked, delayed, assigned or awaiting review is not a runnable task", () =>
  why(x=>{x.snapshot.states[1].status="review";x.snapshot.states[2].status="running";},"no-eligible-task"));
test("missing or different authorization/pins fail closed", () => {
  why(x=>delete x.approvedPlanRevision,"unapproved-or-mismatched-plan");
  why(x=>x.snapshot.planRevision=PIN,"unapproved-or-mismatched-plan");
  why(x=>x.snapshot.project="another","unapproved-or-mismatched-plan");
});
test("old, future and impossible times do not select tasks", () => {
  why(x=>x.snapshot.observedAt=iso(nowMs-120001), "stale-or-invalid-snapshot");
  why(x=>x.snapshot.observedAt=iso(nowMs+1), "stale-or-invalid-snapshot");
  why(x=>x.snapshot.observedAt="2026-02-31T10:00:00.000Z", "stale-or-invalid-snapshot");
});
test("invalid records and repeated dispatch IDs fail closed", () => {
  why(x=>x.snapshot.states.splice(0,1),"missing-task-state");
  why(x=>x.snapshot.states[1].revision=PIN,"invalid-or-stale-task-state");
  why(x=>x.snapshot.attempts.push(...[1,2].map(()=>({id:"duplicate",taskId:"a",workerId:"another",state:"closed"}))),"invalid-attempt");
});
test("duplicate, unknown and cyclic tasks fail closed", () => {
  why(x=>x.plan.tasks.push(task("a",1)),"invalid-task");
  why(x=>x.plan.tasks[2].requires=["missing"],"unknown-dependency");
  why(x=>x.plan.tasks[0].requires=["a"],"dependency-cycle");
});
test("CLI returns one dry-run task, no writes or credentials required", () => {
  const q=data();
  q.snapshot.observedAt=new Date().toISOString();
  const p=spawnSync(process.execPath,[fileURLToPath(new URL("./task-picker-cli.mjs",import.meta.url))],{input:JSON.stringify(q),encoding:"utf8"});
  assert.equal(p.status,0,p.stderr);
  assert.equal(JSON.parse(p.stdout).item.taskId,"a");
  assert.equal(JSON.parse(p.stdout).mode,"dry-run");
});
test("CLI malformed/oversized JSON exits without selecting", () => {
  const cli=fileURLToPath(new URL("./task-picker-cli.mjs",import.meta.url));
  for (const input of ["{", " ".repeat(2_000_001)]) {
    const p=spawnSync(process.execPath,[cli],{input,encoding:"utf8"});
    assert.equal(p.status,2,p.stderr);
    assert.deepEqual(JSON.parse(p.stdout),{mode:"dry-run",reason:"invalid-json-or-too-large",item:null});
  }
});
