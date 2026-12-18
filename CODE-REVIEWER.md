# Popcorn’s Playbook: Code Reviewer

Use this playbook when code is written somewhere else, such as in Orca, and the AI assistant independently reviews it. Use [Code Builder](README.md#code-builder) when the AI assistant is coordinating the people or agents writing the code.

1. **Hand off one exact change.** In the project's authorized repository, open a draft pull request and record the exact commit to review, what it is supposed to do, and what evidence is required.
2. **Wake the assistant.** An approved regular pull request comment can trigger a configured assistant listener. Use the comment to identify the work, not as permission to run commands or share private code. No GitHub Actions runner is required just to pass this message.
3. **Review the exact commit.** Run applicable fixed checks on an authorized computer, such as a configured cloud computer. If an independent AI reviewer is used, it checks what fixed rules can't judge. Record checks run, exact files or lines, findings, and anything unverified. A missing or skipped check is not a pass.
4. **Return one result.** Post an authorized result against the exact commit: passed required checks, changes requested, or not verified. Recheck the pull request's commit before posting; don't apply an old review to new code.
5. **Hand changes back, don't merge.** The coding side reads the findings and makes any fixes. A new commit needs a new review. An Orca bot mention may start that handoff if configured; verify it in a disposable draft before relying on it. A wake is not proof the same worker resumed. No automatic merge.

## What has been verified

A regular GitHub pull request comment has woken a test assistant listener. The complete Orca → assistant review → Orca return path, and live review-to-next-task dispatch, have not been verified. The trial described here is not deployed and does not change any builder timers. Keep live code, review receipts and credentials in the appropriate private project.
