# Dot's Playbook

A small supervisor loop for an **existing** worker queue. The loop checks one lane, confirms the exact stopped worker and current project checkpoint, claims one next independent item, and records what happened. A worker's report never closes a project.

## Run the offline checks

Use Node.js 20 or newer. No dependencies or credentials.

```sh
node --test task-picker.test.mjs supervisor.test.mjs
```

The [read-only task picker](TASK-PICKER.md) can also be run on an approved snapshot without dispatching anything.

## Supply adapters

The module itself does not start a server, register a trigger, or send requests. An embedding program must provide all adapters. Missing adapters fail immediately.

| Adapters | Contract |
| --- | --- |
| `grantClaim`, `revalidateClaim`, `releaseClaim` | One time-limited lease per project and lane. Return a unique, increasing fencing token encoded as a string. Validate and release only that exact lease. |
| `getProject`, `verifyProjectEvidence` | Return the authoritative snapshot with revision, exact worker ID, assignment generation and checkpoint. Verify current project evidence independently and return the same revision. Only trusted authorization may set `authorizedStop`. |
| `getWorker`, `nextItem` | Read live identity, project, lane, generation and state. Choose a distinct runnable item from the authoritative queue; keep blocked items and their reasons there. |
| `getUnresolved`, `reserveDispatch`, `confirmDispatch` | Durable bookkeeping. Atomically check fence and reserve one attempt per exact assignment. Retain unknown outcomes and never retry the same assignment. Check the exact worker again before considering a later assignment. |
| `resumeIfCurrent` | The execution boundary must atomically honor the current fence, idempotency key, exact worker, generation, scope, stopped state and checkpoint. Return a matching acknowledgment or refuse. If the provider cannot enforce this, do not attach a live adapter. |
| `appendProof` | Record structured status, scope and IDs independently from worker text, adding a trusted timestamp. Do not publish private evidence or credentials. |

A stopped worker and an idle project are not the same thing. Finding no runnable item leaves the project open. Only independently verified evidence or an authorized user stop can close it. Unknown acknowledgment does not mean failure and does not authorize another attempt for the same assignment.

The supplied fixture simulates leases, identities, lost replies and evidence. It does **not** prove a production provider's event delivery, durable storage or atomic restart guarantees. No provider integration, hooks, secrets, or deployment configuration is included.
