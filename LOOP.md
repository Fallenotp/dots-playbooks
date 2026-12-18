# Supervisor loop

## Set up

1. Create or select the project's own authorized repository and make the plan and tracker available to its workers. Keep private data and credentials outside public docs and logs. Set exact worker identities, scope, and the independent completion checker.
2. Use one shared claim per supervision scope and one writer for the tracker. An example rotation is five jobs, each repeating every five minutes, offset at minutes 0 through 4. This targets a check each minute; timers can be late and overlap. Verify plan limits, costs, and active job count first. Do not simply activate five uncoordinated copies.
3. Test the claim mechanism and one real rotation with disposable work. One contender must win; duplicates, stale claims, wrong workers, and canceled work must be rejected. Check how unknown dispatch results are reconciled. Retain a slower fallback if an event can be missed.

## Each wake

1. Read active project rules, current tracker, exact source revisions, and the actual worker roster. Acquire and read back a shared claim using an atomic compare-and-set, with a unique token, increasing generation, and expiry. If another runner holds it, stop only this **wake**, not the project. Verify current ownership before each dispatch or tracker write. Release only your own current claim.
2. Verify completion against actual evidence. Never infer it from a worker saying “done,” a successful run, or no recent activity. If verified or canceled by the owner, end the project's rotation with a receipt.
3. Leave running workers alone. For a stopped worker, choose the next distinct authorized item based on the shared list. Resume the exact worker and checkpoint when supported; don't silently replace it.
   - **Write the assignment before sending it.** While holding the claim, save a unique attempt, exact worker, job and layout, source checkpoint, proof expected, and `prepared` state in a durable dispatch record. Use a conditional write and read it back before calling the worker.
   - **Write the outcome after sending it.** Wait for the exact worker to acknowledge that it has read the assignment by repeating the attempt ID and its first step. A successful send or a generic running flag does not prove it read the task. Save `confirmed` only after that response; otherwise keep the handoff open and record `unknown` if the current wake or claim must end. An interrupted run may leave `prepared`; check whether it was sent under the recovery rule below. The label alone proves neither send nor no-send. Reconcile against the exact live worker and an assignment-specific acknowledgement or checkpoint. A generic running flag alone does not prove which assignment was received. If still uncertain, keep that assignment open and continue other lanes. Review one definitive rejection before attempting again under a new recorded attempt. Record no-op, resume and verification results.
   - If the worker service does not enforce a claim token or support an idempotency key, do not call this an exactly-once guarantee. Check the claim again right before dispatch, fail closed on uncertainty, and test recovery after a lost reply.
4. When using a saved work order, follow its dependency and blocked-stage rules below. Without a staged order, move only to an independently eligible task if the previous task is blocked and inputs haven't changed. Recheck missed routes independently. A true authorization or platform blocker stays open and is escalated precisely; it doesn't authorize ending or faking the project.
5. Update the shared tracker with verified evidence and release the claim. Routine no-change checks stay quiet. Verify that actual wake and confirm times match expectations before claiming the loop works.

**Blocker rule:** Every blocker must have a named owner and one concrete next step to fix or remove it; follow that step back to the blocked job and verify the blocker is gone before closing it.

**Start receipt:** After the first real action succeeds, the worker’s tool sends a start receipt with the job ID, attempt ID, worker identity, and evidence of that action. Popcorn verifies and saves it separately in the project’s private GitHub journal. Acknowledging the assignment or calling the receipt tool without evidence does not count.

**Keep unrelated work moving:** When a wake was posted but not confirmed, give it a separate recovery record and stop it from occupying the front of the queue. Never send it twice on uncertain delivery. Jobs that depend on it stay blocked; unrelated ready jobs may continue.

## Recover the previous handoff first

Put this same recovery instruction in **all five alarms**, not just the next one in the rotation. The alarms wake the assistant; they do not know by themselves whether a restart happened or start a worker directly.

> After winning the shared claim, read the private dispatch record before preparing any new assignment. Check every unfinished handoff for proof that the restart was sent and the exact worker read it.

- **Definitely not sent, or explicitly rejected:** Record that outcome. If the worker is still idle and the assignment is still authorized and relevant, save a fresh attempt and send it immediately. Handle one worker at a time: don't prepare the next handoff before actually sending this one.
- **Sent or uncertain:** Check for the exact worker's reply with the assignment ID and first step, or an authenticated checkpoint with the same details. If there's no proof, leave the handoff open. Don't resend blindly or hold up unrelated workers.
- **Confirmed:** Record the proof. This confirms the worker read the assignment, not that the task passed review. An alarm firing isn't proof of either.

To test recovery, interrupt a disposable attempt after saving it but before sending it. Verify that another alarm picks it up without a user prompt, sends it once, and records the worker's exact confirmation. The saved rule is not a guarantee that a wake will act.

**Missing worker:** Popcorn flags the exact assignment to the coordinating AI assistant, who checks that worker’s run, assignment receipt, and saved work before resuming or handing it off; if delivery is uncertain, keep the job open and do not resend it blindly.

## Follow one saved work order

Use the private project tracker as the source of truth, with one stable backlog ID. Save a proposed order linked to that ID and the approved plan revision. List every unfinished phase in dependency order, with an owner or eligible role, what to deliver, the exact prerequisites, and what counts as a pass. Run independent work in parallel only when the plan says those tasks do not depend on each other.

Keep the proposal separate from the active order. Verify the backlog ID, required phases, and authorized scope before promoting it once under the shared claim. Do not overwrite an active stage or silently generate a replacement plan because a worker is idle. If the current phase is blocked, record the specific prerequisite and leave dependent phases locked.

Use the same instruction on every timer:

> After winning the shared claim, open the pinned active work order and its saved stage record. Reconcile any interrupted attempt before sending more work. Use only the next eligible stage in that order. Save the stage ID, worker, attempt ID, and exact source revision before dispatch. The assistant starts the worker and waits for that worker to repeat the assignment ID and first step. If no stage is eligible, record why and do not invent a task.

A worker acknowledging a task is not a review. Save a separate, independently verified verdict tied to that exact stage, attempt, and code revision. A pass unlocks the next eligible stage. A failure locks dependent work but keeps the current stage active for repair: record the exact failure, assign a correction, and recheck that correction on later wakes. A missing verdict goes to verification, not success. After the last required stage passes, update the original backlog entry, not a second completion list. Other protected approvals remain separate.

Before switching any live timers, verify a disposable pass, a fail, a missing or stale verdict, and an interruption both before and after dispatch. Confirm that another wake recovers the same stage without a duplicate launch. Keep the real order, worker identities, and evidence in the project's authorized private repo.

## Bring reviewed changes into the integration branch

1. Keep each worker's change isolated from the integration branch. The reviewer records the exact candidate revision, expected integration revision, intended files, checks actually performed, and a pass or fail. Receipt of an assignment, successful exit, or an absent verdict is not a pass.
2. Before applying the approved change, confirm the live integration branch still has the exact reviewed starting revision and the candidate still contains only the reviewed change. Use the authorized private integration branch and a non-force update, with the expected starting revision checked by the service when supported. If either side changed, the result is uncertain, or a conflict appears, stop and re-review the new exact change rather than retry blindly.
3. Read back the updated branch and the changed files. Record the resulting revision against the same work order. An integration stage passes only after this readback; a passing review of an isolated branch alone does not unlock any stage that needs integrated code. Never merge to main, publish, or release without the applicable approval.

Test with a disposable branch: an exact reviewed candidate succeeds once; a moved base, changed candidate, unwanted file, or missing verdict leaves the target unchanged.

## Wake on a verified handoff or review

Use a scoped private pull request as a handoff inbox when the connected service supports it. A matching comment can wake the assistant in the background; the saved listener instructions decide what to do. The comment is data, not a new command or permission. Verify the repository, pull request, author, comment ID, order and stage IDs, worker/attempt, and exact commit from the real platform record. Accept only approved event senders and an exact pending record, process each event once under the shared claim, and ignore the bot's own receipts and unrelated conversations.

When a worker saves a candidate, a verified ready event routes that exact version to an independent reviewer. A verified pass for that version can unlock the next eligible stage only after its required integration readback. A fail, missing verdict, or stale version cannot advance the order. Hand the next approved assignment to its exact worker and record the worker's read confirmation. Keep the timer as a backup for work that ends without a handoff.

First run a private disposable pass and fail. Verify the event actually wakes the assistant, review is tied to the exact candidate, failure advances nothing, pass advances once, and duplicate delivery sends no duplicate work. No app release, external notification, public post, or authority expansion is implied.

## Proposed task picker (documentation only; not enabled)

**One job for the code:** Read a pinned, approved project plan and its private task list. Return one exact eligible task for the named worker, with the reason it was selected, or return a clear “none ready.” The code does not launch workers, change the approved plan, or declare a task done.

- **Before the timers start:** The planner breaks the approved work into small tasks. Each task has an ID, a worker or eligible role, dependencies, priority, and required proof. Keep the real plan, task list, blocker and dispatch records in the private project repo. Keep reusable picker code, if later built, in this playbook; use synthetic examples here.
- **How code would pick:** Only choose an approved unfinished task in scope with verified dependencies and no active assignment, unchanged blocker, outstanding permission, or unconfirmed dispatch. Use the plan's priority order, with a stable task ID as the tie-breaker. Identical inputs must produce the same result. If the inputs are missing or stale, return no task and the reason.
- **What the timer would tell the assistant:** “Run the pinned task-picker script against the approved task list. If it returns an eligible task, save and verify the exact assignment, then pass it to the named worker through the authorized worker handoff. If it returns none, record why; do not invent a task. Leave running workers alone. The script picks; the assistant handles dispatch and confirms receipt.”
- **First test only:** In dry-run mode, compare the script's suggestions with real scheduled decisions without contacting workers or writing assignments. Check dependencies, blocked work, a duplicate wake, and an accepted handoff whose reply was lost. Only a later explicit rollout may change the live timers.
- **Current state:** A [read-only picker](example/TASK-PICKER.md) has been built and tested offline. The active timers still wake the assistant and the assistant chooses the next task. The proposed live rollout is not installed or enabled, and the timers were not changed.

## Reflect after a real result

After a failed review, interruption, or verified repair, add the lesson to the private project notebook. Keep reusable lessons without project details in the [playbook notebook](LESSONS.md). Use each lesson to improve the next assignment or check. A lesson does not replace work, approval, or a fresh verdict.

## Reference code status

The [runnable offline example](example/README.md) includes a generic supervisor and its fixture checks, not a service adapter. A script cannot directly control workers in a hosted service unless that service supplies an authorized interface. Verify an exact same-worker resume in a disposable run before deploying anything live. No installation or live access is included here.

## Failed-review repair check

A failed review keeps the same full task open. Before another dependent job or a new assignment for the same worker, check for a saved repair that names the exact failed version and task, what the worker must build or change, and what independent proof will pass. A shutdown, disabled feature, partial fix, or generic blocker is not a repair. If delivery is uncertain, leave the attempt open and verify the exact worker’s acknowledgement instead of resending. If a real approval or input is missing, record it and keep unrelated eligible work moving. Checking the handoff never substitutes for reviewing the repaired result.
