# Read-only task picker

The picker returns **one recommendation or none**. It opens no network connections, launches no workers, writes no assignments, and does not change any timer. It is a reference implementation, not a deployed Dot integration.

## Run tests

Use Node.js 20 or newer, from the `example` folder:

```sh
node --test task-picker.test.mjs supervisor.test.mjs
```

The suite checks deterministic choices, priority, dependencies, permissions, worker/lane identity, malformed and stale input, overlapping assignments, a lost reply after the provider mock accepts a dispatch, and the existing supervisor's `nextItem` seam. All worker-facing tests use in-memory mocks.

## Run one dry check

```sh
node task-picker-cli.mjs < approved-snapshot.json
```

Only feed observations that were checked and authorized outside the script. Keep actual plans and snapshots in the private project workspace, not this public example.

- `approvedPlanRevision`: the exact approved Git object ID, independent of the received plan. Must match `plan.revision` and `snapshot.planRevision`.
- `plan`: `project`, `revision`, and `tasks`. Each task has `id`, `lane`, optional `workerId`, its own `revision`, nonnegative integer `priority` (smaller numbers first), and a `requires` array of task IDs. The approved plan supplies the priority.
- `snapshot`: the same `project`, `planRevision`, a fresh UTC ISO timestamp `observedAt` with milliseconds, `worker` with `id`, `lane`, exact Git `checkpoint` and `state`, plus `states` and `attempts`. The CLI allows observations up to two minutes old and rejects future times.
- `states`: exactly one per task. Each has `id`, exact task `revision`, `status` (queued, blocked, running, review, done or cancelled), and explicit `permissionApproved`. Optional `blocker` has `recordedKey` and `currentKey`. A task on hold does not unblock itself. Optional independently verified dependency `evidence` has `verified`, `taskRevision` and `receiptId`.
- `attempts`: exact `id`, `taskId`, `workerId` and `state` (prepared, unknown, confirmed, running, closed or rejected). A prepared, unknown, confirmed or running assignment is held. Only a trusted outside check may record closure or rejection. A generic worker status is not enough to clear the record.

Read the result's `reason` and `item`. An item contains only the exact chosen task, worker, plan revision and checkpoint identifiers. No eligible task is a valid dry-run outcome; invalid inputs fail closed with exit code 2. A recommendation is not permission to dispatch, an approval, or proof of completion. The example's test integrates the picker at `nextItem`; nobody has connected a live scheduler adapter.
