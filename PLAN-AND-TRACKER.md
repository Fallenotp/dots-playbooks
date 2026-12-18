# The plan and the tracker

## Put this in the plan before work starts

- End result, exact customer or operator entry point, written acceptance checks and what is out of scope.
- Project repository and visibility, exact starting revision, permitted working branches or directories, one owner per non-overlapping lane, and the release authority.
- Dependencies, permitted computers and services, runtime/build/test order, budget, required approvals and what requires escalation.
- Prioritized tasks with durable identifiers, precise expected proof, owner, and a pointer to the next applicable unclaimed item. Keep partially done and missing work visible.
- Final evidence checker: what exact revision and results mean done, what cannot substitute for them, and how to separately record unrun verification.

## Don't put this in the plan

- Undefined completion such as “looks ready,” a count without evidence, or a worker's final note.
- Global stop rules for one missing prerequisite, time spent, a checkpoint, or an individual worker's queue being exhausted.
- “Do whatever it takes,” implicit permission for spending, production, publishing, personal device access, or credentials. Protect the actual boundary and allow other authorized work to proceed.
- Cross-repo secrets, private links, personal records, or content the project owner did not authorize for this audience.

## One shared tracker

| Field | Required detail |
|---|---|
| ID and goal | Stable task ID, exact expected result and target |
| Owner | One lane/worker at a time; explicit handoff before changes |
| State | Ready, in progress, blocked, submitted, verified, or canceled |
| Source and proof | Base revision, output revision, relevant files, acceptance evidence and unrun checks |
| Blocker | Exact evidence, least missing prerequisite, independently checked when possible |
| Next step | Another ready task, a changed input that permits a retry, or a precise decision |
| Attempt | Assignment generation, latest checkpoint, and supervisor result |

A blocker is a claim until another worker or supervisor checks it. Look for an existing implementation, a private branch with pending integration, or a distinction between an implementation block and a test-only block. Close nothing based on names, placeholders, duplicate work, unverified evidence, or stale revisions.
