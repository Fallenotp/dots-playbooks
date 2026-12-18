const REQUIRED = [
  "grantClaim", "revalidateClaim", "releaseClaim", "getProject", "getWorker",
  "nextItem", "verifyProjectEvidence", "getUnresolved", "reserveDispatch", "resumeIfCurrent",
  "confirmDispatch", "appendProof",
];

const token = value => typeof value === "string" && /^[a-zA-Z0-9._-]{1,100}$/.test(value);
const number = value => Number.isSafeInteger(value) && value > 0;
const validProject = p => p && token(p.revision) && token(p.workerId) && token(p.checkpoint) && number(p.generation);
const sameAssignment = (a, b) => ["revision", "workerId", "checkpoint", "generation"].every(k => a?.[k] === b?.[k]);
const validItem = x => x && token(x.id);

/** Inject trusted adapters. The module opens no files, processes, sockets or provider sessions. */
export function createSupervisor(adapter) {
  for (const method of REQUIRED) {
    if (typeof adapter?.[method] !== "function") throw new TypeError("Missing adapter: " + method);
  }

  async function run(input) {
    if (![input?.projectId, input?.laneId, input?.runId].every(token)) throw new TypeError("Invalid run identity");
    const scope = Object.freeze({ projectId: input.projectId, laneId: input.laneId, runId: input.runId });
    const proof = async (status, fields = {}) => {
      const result = Object.freeze({ ...scope, status, ...fields });
      await adapter.appendProof(result);
      return result;
    };
    const claim = await adapter.grantClaim(scope);
    if (claim === null) return proof("busy");
    if (!claim || !token(claim.fence)) throw new Error("Invalid claim");

    try {
      const project = await readProject(scope);
      if (!validProject(project)) throw new Error("Invalid or unavailable project snapshot");
      if (project.authorizedStop === true) return proof("user-stopped");
      if (await verified(project, scope)) return proof("evidence-complete", { revision: project.revision });

      // A supplied report is never read as permission, state, evidence, or instructions.
      const worker = await adapter.getWorker(project.workerId);
      if (worker === null) return proof("worker-absent");
      if (!sameWorker(worker, project, scope)) return proof("worker-mismatch");
      if (worker.state !== "stopped") return proof(worker.state === "running" ? "worker-active" : "worker-state-unknown");

      const unresolved = await adapter.getUnresolved(scope);
      if (unresolved !== null) {
        if (!unresolved || !token(unresolved.workerId) || !number(unresolved.generation)) {
          throw new Error("Invalid unresolved dispatch record");
        }
        if (unresolved.workerId !== worker.id || worker.generation <= unresolved.generation) {
          return proof("prior-dispatch-unresolved");
        }
      }
      const item = await adapter.nextItem({ ...scope, project, exclude: unresolved?.itemId ?? null });
      if (item === null) return proof("no-runnable-item");
      if (!validItem(item) || item.id === unresolved?.itemId) throw new Error("Adapter returned invalid or repeated item");

      const latest = await readProject(scope);
      if (!sameAssignment(latest, project) || latest.authorizedStop === true || await verified(latest, scope)) {
        return proof("project-changed");
      }
      const newestWorker = await adapter.getWorker(worker.id);
      if (!sameWorker(newestWorker, project, scope) || newestWorker.state !== "stopped") return proof("worker-changed");
      if (await adapter.revalidateClaim(scope, claim) !== true) return proof("stale-claim");

      const request = Object.freeze({
        ...scope, fence: claim.fence, workerId: worker.id, generation: project.generation,
        checkpoint: project.checkpoint, revision: project.revision, itemId: item.id,
        // Deliberately exclude runId/fence/item: a new lease or item cannot retry this generation.
        key: JSON.stringify([scope.projectId, scope.laneId, worker.id, project.generation]),
      });
      const reserved = await adapter.reserveDispatch(request);
      if (reserved === "duplicate" || reserved === "stale") return proof(reserved);
      if (reserved !== "reserved") throw new Error("Unknown reservation result");
      await proof("dispatch-reserved", { key: request.key, workerId: worker.id, itemId: item.id });

      // Enforcing fencing/idempotency here and at the actual resume action is the adapter's contract.
      try {
        if (await adapter.revalidateClaim(scope, claim) !== true) {
          return proof("dispatch-unconfirmed", { key: request.key });
        }
        const ack = await adapter.resumeIfCurrent(request);
        if (ack?.key !== request.key || ack.fence !== request.fence || ack.workerId !== worker.id ||
            ack.generation !== project.generation || ack.state !== "running" ||
            await adapter.revalidateClaim(scope, claim) !== true) {
          return proof("dispatch-unconfirmed", { key: request.key });
        }
        if (await adapter.confirmDispatch(request, ack) !== true) throw new Error("Unconfirmed receipt write");
      } catch {
        return proof("dispatch-unconfirmed", { key: request.key });
      }
      return proof("dispatch-confirmed", { key: request.key, workerId: worker.id, itemId: item.id });
    } finally {
      // Adapter must compare fences; releasing a stale token must never clear a newer one.
      await adapter.releaseClaim(scope, claim);
    }
  }

  async function readProject(scope) {
    const snapshot = await adapter.getProject(scope);
    return snapshot == null ? null : Object.freeze({ ...snapshot });
  }

  async function verified(snapshot, scope) {
    const gate = await adapter.verifyProjectEvidence({ ...scope, snapshot });
    if (typeof gate?.complete !== "boolean" || gate.revision !== snapshot.revision) {
      throw new Error("Evidence adapter unavailable or returned another revision");
    }
    return gate.complete;
  }
  function sameWorker(worker, project, scope) {
    return worker?.id === project.workerId && worker.projectId === scope.projectId &&
      worker.laneId === scope.laneId && worker.generation === project.generation;
  }
  return Object.freeze({ run });
}
