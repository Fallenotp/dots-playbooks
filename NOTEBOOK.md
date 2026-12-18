# A project notebook that stays current

Every delegated project has a notebook in its own authorized repo. It is more than chat history: agent reports survive worker restarts, and the current answer is fast to find.

| File | What it holds | Who writes |
|---|---|---|
| PROJECT-CHECKLIST.md | Setup, work and close-out checks | Project owner or supervisor |
| STATUS.md | Current counts, exact source pins, active jobs, blockers, timestamp, latest event cursor | One claimed supervisor at a time |
| notebook/events/ | One immutable JSON record per handoff, change or blocker | The worker responsible for that event |
| notebook/decisions.md | Approved decisions, changed requirements, evidence links | Project owner or authorized supervisor |

## Worker entry

Use a unique path based on run and event ID so concurrent reports do not overwrite a common file. Save on the worker's authorized branch if workers cannot write the reporting branch. A scheduler may pull these records into the canonical notebook; it must preserve event origin, exact source revision and deduplication key.

```json
{
  "event_id": "work-042-attempt-3-checkpoint-2",
  "timestamp_utc": "2030-01-01T12:00:00Z",
  "worker": "local-ui",
  "task_id": "UI-042",
  "attempt": 3,
  "kind": "checkpoint",
  "target": "tablet",
  "source_revision": "<exact commit>",
  "result": "saved branch patch; not merged",
  "evidence": ["<authorized source or report reference>"],
  "verification": "not_run",
  "blocker": null,
  "next_task_id": "UI-043"
}
```

## Make one live read enough

1. The worker writes its event after each material result, not just at the end of its turn. Store links to evidence rather than unrestricted logs or secrets.
2. On a wake, a claimed supervisor reads new events after the prior cursor, rejects stale/replayed events, confirms exact integrated source and any performed test results, and writes a new STATUS.md. Evidence, not agent wording, moves a row to verified. Keep private worker progress visible but separate from integrated progress.
3. STATUS.md starts with **checked at**, **current integrated revision**, **latest event seen**, and separate counts for verified, partial, missing, blocked, and not run. Status is unknown if the source cannot be read. Counts for different app targets never get combined unless the project explicitly defines that roll-up.
4. When asked for an update, read STATUS.md and verify its pins/cursor against the live source before giving counts. If it is stale, reconcile only the changes since the cursor. The raw entries explain why counts changed without rereading every chat or diff.

The notebook does not extend agent permissions, make work free, or prove real-time event delivery. The operating system or service still sets timing, usage and access limits. The included supervisor example does not ship a live notebook adapter.
