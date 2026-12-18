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
   - **Write the outcome after sending it.** Save `confirmed` after a positive acknowledgement, or record `unknown` if the result is unclear. An interrupted run may leave `prepared`; recover it as unknown, not as permission to send it twice. Reconcile against the exact live worker and an assignment-specific acknowledgement or checkpoint. A generic running flag alone does not prove which assignment was received. If still uncertain, keep that assignment open and continue other lanes. Review one definitive rejection before attempting again under a new recorded attempt. Record no-op, resume and verification results.
   - If the worker service does not enforce a claim token or support an idempotency key, do not call this an exactly-once guarantee. Check the claim again right before dispatch, fail closed on uncertainty, and test recovery after a lost reply.
4. When the previous task is blocked and inputs haven't changed, move to a different exact task. Recheck missed routes independently. A true authorization or platform blocker stays open and is escalated precisely; it doesn't authorize ending or faking the project.
5. Update the shared tracker with verified evidence and release the claim. Routine no-change checks stay quiet. Verify that actual wake and confirm times match expectations before claiming the loop works.

## Reference code status

The [runnable offline example](example/README.md) includes a generic supervisor and its fixture checks, not a service adapter. A script cannot directly control workers in a hosted service unless that service supplies an authorized interface. Verify an exact same-worker resume in a disposable run before deploying anything live. No installation or live access is included here.
