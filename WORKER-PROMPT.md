# Worker prompt template

> Work on **[project, task ID, owner lane, exact base revision, target]**. The required result is **[observable result]**, verified by **[accepted evidence]**. Acknowledge that you read the task before starting: repeat the exact assignment ID and the first thing you will do. A generic 'running' status is not an acknowledgement. Edit only **[authorized scope]**; do not use **[explicitly excluded actions]**. The shared tracker is **[authorized location]**. Save an exact checkpoint, report what changed and what was not tested, then immediately start **[distinct next ready item]**. If this item is blocked, report the exact code or result that proves it, name the missing prerequisite, set only that item aside, and continue authorized independent work. Never count a progress report as verified completion.

## What counts as worker completion on any project

Write the checkable finish line in every assignment before dispatch. A builder must finish the whole requested change in the actual project, inspect its own finished source against the requirements, trace the relevant app entry point and wiring, fix problems it finds, and save and reread the exact revision in the authorized repository. Report what was checked, what could not be checked, and any unresolved requirement. Merely pushing a patch, preparing a handoff, or reporting partial work does not count. Source inspection can verify wiring in code, not that the product runs without bugs.

Assign build, simulator, device, integration, or live tests only when the worker has verified access, permission, and a task that permits those checks. If the worker cannot run them, explicitly mark them not run and assign them separately to the verification owner. If the missing check is itself the assigned task, keep that task open. Never present builder completion as an independent review, product test, whole-stage pass, or release authorization.

## Include
- Exact file/branch scope, task and next fallback, explicit permission and test boundaries, specific evidence required, and checkpoint format.
- Test-only gaps and the separate release gate. Preserve work when a dependency is missing. Inform the supervisor promptly if an independent assignment is needed.

## Do not include
- “Stop when you hit a blocker,” “stop after this pass,” “continue where possible,” “hand off and finish,” or “tell me if you can't find another task.”
- Instructions that let a worker mark its own checkpoint as project completion.
- Approval bypasses, invented proof, expanded permissions, or vague wording that turns a restriction on one action into a stop for all work.

A turn may still end. Report the true state: the assignment stays open unless independent proof closes it or the user cancels. If the entire authorized queue is genuinely blocked, name the missing decisions precisely; do not mark the project complete or repeat an unchanged attempt indefinitely.
