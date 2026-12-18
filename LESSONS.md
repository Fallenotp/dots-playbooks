# Lessons notebook

After each meaningful review or repair, record what went wrong, how it was noticed, what changed, what independently verified the correction, and what remains unproven. Share only reusable patterns here. Keep project records, people, code revisions, task IDs, and sensitive details in the authorized private project notebook.

| Mistake | What we learned | Rule for the next run |
|---|---|---|
| Treating a worker's final message as completion | The worker ended its turn; the project still had unmet requirements. | Close a stage only with its required verified evidence. |
| Preparing an assignment without actually sending it | Later checks could not tell whether it went out. | Reconcile the exact send, then send once if definitely unsent. Confirm the worker read it. |
| Counting activity instead of completed work | Several small fixes did not add one working tool. | Assign the entire acceptance requirement, and count only an integrated, independently checked result. |
| Calling a code change a test pass | Source reading and app/device tests prove different things. | Report source wiring, builds, and actual tests separately. |
| Treating a failed check as a reason to stop | A failure identifies the correction to do next. | Return the failed stage with the exact finding, assign the repair, then re-review. Keep unrelated eligible work moving. |

## Reflection after review

1. Save the verdict and the exact evidence in the private project notebook. Distinguish a mistake, a missing prerequisite, and an untested claim.
2. For a failed or unconfirmed result, save the correction or the precise condition needed to continue, with a named owner and a next check. The next wake resumes the repair rather than closing it, inventing unrelated work, or silently waiting.
3. If the same repair fails again without new evidence, do not loop the same prompt. Independently check the cause, change the approach or surface the specific approval needed, and keep the item open.
4. When the repair passes, record the proof, update the reusable lesson if it changed, and advance only the eligible dependent stage.
