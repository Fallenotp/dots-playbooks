# Project checklists

Keep these in the project's own repository. Use a private repository for private work. Check an item only when the named evidence exists, not because a worker reported progress.

## Before starting

- [ ] Goal, excluded work, authorized tools and devices, budget, and who approves protected actions are written.
- [ ] Exact starting revision and separate working areas are pinned. One owner per overlapping area.
- [ ] The task list and neutral done check are ready. Define what is built, integrated, tested, and released separately.
- [ ] Create the project's [notebook](NOTEBOOK.md), with a committed status snapshot and event format.
- [ ] Each worker gets one exact assignment, evidence needed, and a distinct fallback. Verify scheduler ownership and policy limits before enabling recurring work.

## On every handoff

- [ ] Save the exact assignment before sending it. Wait for the named worker to repeat the assignment ID and its first step.
- [ ] Mark the handoff confirmed only after that exact response. If the current wake ends, keep the handoff unconfirmed and reconcile on the next wake; do not resend blindly or assign that worker another task. Unrelated workers may continue.

## On every checkpoint

- [ ] Worker records an event with exact job, revision, result, proof, blockers, and test status, then continues to the next authorized task.
- [ ] Supervisor reads new events after the saved cursor, checks the exact current source, and keeps unmerged work separate.
- [ ] New blocker has exact evidence, smallest missing prerequisite and an independent review. Leave it open, assign different work, and retry only when something changes.
- [ ] Update the readable status snapshot with counts, source revision and check time. If the source is unavailable, say so instead of presenting old counts as current.

## Before closing

- [ ] Review the exact saved change against its required evidence. A worker’s “I read it” confirms delivery only; it is not approval, verification, or a passed review.

- [ ] Every required ID has independent proof against the target revision. No duplicates, missing items, or placeholders counted.
- [ ] Record unrun checks separately. Never release just because source was saved.
- [ ] Record the closure reason and approved outputs, then pause recurring supervisors for only that project. Preserve the audit trail.
