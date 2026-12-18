# Popcorn Playbook

Popcorn is our adaptation of [Noodle](https://github.com/poteto/noodle) for coordinating project work. Dot is the current coordinating assistant; another assistant can take that role. GitHub and Slack are ways to communicate, not requirements for the assistant’s identity.

- [Code Builder](#code-builder): plan the work, assign coding agents, and keep progress moving.
- [Code Reviewer](CODE-REVIEWER.md): independently check code written elsewhere and return the findings.

## Code Builder

A practical workflow for keeping a team of coding agents making progress without letting a run ending count as the project finishing.

1. [Write the project plan and tracker](PLAN-AND-TRACKER.md) before launching workers.
2. [Give workers a bounded prompt](WORKER-PROMPT.md) that makes the next task clear.
3. [Run the supervision loop](LOOP.md) against a single shared tracker and claim.
4. [Set up event listeners and review handoffs](LISTENERS.md) in order, with a receipt for the wake and any assignment.

Use the [project checklists](PROJECT-CHECKLIST.md) and keep a [running project notebook](NOTEBOOK.md) so status survives worker handoffs.

**The rule:** A checkpoint, final reply, elapsed time, or one blocked task never completes a project. Completion comes from evidence checked against the actual work. A worker can still end its session. The supervisor keeps the assignment open and can resume it when supported.

This is a reusable playbook, not an official integration or an installation. Give each new implementation its own authorized repository. Keep the private plan, receipts, logs and worker state out of this public playbook. Public visibility must be an explicit choice for that project's own content.
