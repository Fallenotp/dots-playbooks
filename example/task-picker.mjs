const id = (x) => typeof x === "string" && /^[A-Za-z0-9][A-Za-z0-9._/-]{0,95}$/.test(x);
const sha = (x) => typeof x === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(x);
const obj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const arr = (x, max) => Array.isArray(x) && x.length <= max;
const one = (xs, x) => xs.includes(x);
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const TASK_STATES = ["queued", "blocked", "running", "review", "done", "cancelled"];
const ATTEMPT_STATES = ["prepared", "unknown", "confirmed", "running", "closed", "rejected"];
const IS_HELD = new Set(["prepared", "unknown", "confirmed", "running"]);
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const timestamp = (v) => {
  const n = typeof v === "string" && ISO.test(v) ? Date.parse(v) : NaN;
  return Number.isFinite(n) && new Date(n).toISOString() === v ? n : NaN;
};

function out(reason, item = null) {
  return { mode: "dry-run", reason, item };
}

// Pure selection. Read observations only through trusted, separately authorized adapters.
// No network, worker controls, filesystem writes, eval, or model calls.
export function pickTask(input, { nowMs = Date.now(), maxAgeMs = 120_000 } = {}) {
  const { plan, snapshot } = obj(input) ? input : {};
  if (!obj(plan) || !obj(snapshot) || !id(plan.project) || !sha(plan.revision) ||
      !arr(plan.tasks, 2000) || !arr(snapshot.states, 2000) || !arr(snapshot.attempts, 4000) ||
      !obj(snapshot.worker) || !Number.isSafeInteger(nowMs) ||
      !Number.isSafeInteger(maxAgeMs) || maxAgeMs < 1 || maxAgeMs > 900_000) return out("invalid-input");
  if (plan.revision !== input.approvedPlanRevision || plan.revision !== snapshot.planRevision ||
      plan.project !== snapshot.project) return out("unapproved-or-mismatched-plan");
  const observed = timestamp(snapshot.observedAt);
  if (!Number.isFinite(observed) || observed > nowMs || nowMs - observed > maxAgeMs) return out("stale-or-invalid-snapshot");
  const { worker } = snapshot;
  if (!id(worker.id) || !id(worker.lane) || !sha(worker.checkpoint) ||
      !one(["stopped", "running", "unknown"], worker.state)) return out("invalid-worker");
  if (worker.state !== "stopped") return out(worker.state === "running" ? "worker-running" : "worker-unknown");

  const tasks = new Map();
  for (const t of plan.tasks) {
    if (!obj(t) || !id(t.id) || tasks.has(t.id) || !id(t.lane) || !sha(t.revision) ||
        (t.workerId !== undefined && !id(t.workerId)) ||
        !Number.isSafeInteger(t.priority) || t.priority < 0 || !arr(t.requires, 2000) ||
        !t.requires.every(id) || new Set(t.requires).size !== t.requires.length) return out("invalid-task");
    tasks.set(t.id, t);
  }
  // Reject cycles and unknown dependencies, even outside this worker's lane.
  const degree = new Map(), children = new Map();
  for (const t of tasks.values()) {
    degree.set(t.id, t.requires.length);
    for (const d of t.requires) {
      if (!tasks.has(d)) return out("unknown-dependency");
      if (!children.has(d)) children.set(d, []);
      children.get(d).push(t.id);
    }
  }
  const ready = [...degree.keys()].filter(k => degree.get(k) === 0);
  for (let cursor = 0; cursor < ready.length; cursor += 1) {
    for (const child of children.get(ready[cursor]) ?? []) {
      const n = degree.get(child) - 1;
      degree.set(child, n);
      if (n === 0) ready.push(child);
    }
  }
  if (ready.length !== tasks.size) return out("dependency-cycle");

  const states = new Map();
  for (const s of snapshot.states) {
    if (!obj(s) || !tasks.has(s.id) || states.has(s.id) || !one(TASK_STATES, s.status) ||
        !sha(s.revision) || s.revision !== tasks.get(s.id).revision ||
        typeof s.permissionApproved !== "boolean" ||
        (s.blocker !== undefined && (!obj(s.blocker) || !id(s.blocker.recordedKey) || !id(s.blocker.currentKey))) ||
        (s.evidence !== undefined && (!obj(s.evidence) || !id(s.evidence.receiptId) ||
          typeof s.evidence.verified !== "boolean" || !sha(s.evidence.taskRevision)))) return out("invalid-or-stale-task-state");
    states.set(s.id, s);
  }
  if (states.size !== tasks.size) return out("missing-task-state");

  const usedAttemptIds = new Set(), heldTasks = new Set();
  let workerHeld = false;
  for (const a of snapshot.attempts) {
    if (!obj(a) || !id(a.id) || usedAttemptIds.has(a.id) || !tasks.has(a.taskId) ||
        !id(a.workerId) || !one(ATTEMPT_STATES, a.state)) return out("invalid-attempt");
    usedAttemptIds.add(a.id);
    if (IS_HELD.has(a.state)) {
      heldTasks.add(a.taskId);
      if (a.workerId === worker.id) workerHeld = true;
    }
  }
  if (workerHeld) return out("worker-assignment-unresolved");

  const complete = (taskId) => {
    const s = states.get(taskId);
    return s.status === "done" && s.evidence?.verified === true &&
      s.evidence.taskRevision === tasks.get(taskId).revision && !heldTasks.has(taskId);
  };
  const choices = [...tasks.values()].filter(t => {
    const s = states.get(t.id);
    return t.lane === worker.lane && (t.workerId === undefined || t.workerId === worker.id) &&
      s.status === "queued" && s.permissionApproved && !heldTasks.has(t.id) &&
      (s.blocker === undefined || s.blocker.recordedKey !== s.blocker.currentKey) &&
      t.requires.every(complete);
  });
  choices.sort((x, y) => x.priority - y.priority || cmp(x.id, y.id));
  const t = choices[0];
  if (!t) return out("no-eligible-task");
  return out("approved-prerequisites-verified", {
    projectId: plan.project, planRevision: plan.revision, taskId: t.id,
    taskRevision: t.revision, workerId: worker.id, laneId: worker.lane, checkpoint: worker.checkpoint,
  });
}
