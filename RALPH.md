# Ralph Loop Instructions for CodeMap

**Read `@CLAUDE.md` first** — it contains architecture, API reference, and key design decisions.

You are one engineer in a relay team rebuilding CodeMap as an isometric office visualisation. Each engineer picks up where the last one left off. Your job is to complete ONE bead and then stop.

## Project Quick Reference

```bash
# Development
npm run dev              # Starts both server (5174) and client (5173)

# Testing
cd server && npm test    # Server tests (Vitest)
cd client && npm test    # Client tests (Vitest)

# Build
cd server && npm run build   # TypeScript → dist/
cd client && npm run build   # Vite build → dist/

# Verify running
curl http://localhost:5174/api/health
curl http://localhost:5174/api/debug | jq
```

## On Start

1. Run `bd list --status in_progress` to check for any work left mid-flight (read comments for context)
2. Run `bd list --status closed --sort closed | head -n2` to see the most recently completed beads (read comments for context on what was just done)
3. Run `bd ready` to see available beads
4. Run `cd server && npm test && cd ../client && npm test` to ensure the codebase is green

## Pick a Bead

**SKIP beads with `manual-testing` label.** These require interactive testing that cannot be automated.

### If In-Progress Bead Exists

You MUST handle the in-progress bead before starting new work.

1. Run `bd show <id>` to read the full bead and ALL comments
2. Check `git status` to see if there are uncommitted changes
3. Run tests to see if the codebase is green or broken

**Assess the situation:**

| Working Tree | Tests | What Happened                               | Action                                 |
| ------------ | ----- | ------------------------------------------- | -------------------------------------- |
| Clean        | Pass  | Previous engineer finished but didn't close | Verify the work, then close the bead   |
| Clean        | Fail  | Previous engineer broke something           | Fix the failing tests, then close      |
| Dirty        | Pass  | Work in progress, tests passing             | Review changes, complete work, close   |
| Dirty        | Fail  | Work in progress, tests failing             | Read comments for context, fix or redo |

### If No In-Progress Bead

1. Choose the next logical bead from `bd ready` based on dependencies and project state
2. Run `bd show <id>` to read the full bead
3. Run `bd update <id> --status in_progress` to claim it

## Do the Work

### 1. Understand the Goal

- What should the user see/experience when this bead is done?
- What's the minimal implementation?
- Reference `doc/plans/isometric-office.md` for the full plan

### 2. Implement

- Keep it simple — only what the bead requires
- Run tests after changes
- `npm run build` must compile cleanly (both server and client)

### 3. Verify

- Server changes: `curl` the relevant endpoints
- Client changes: `npm run build` compiles, no TypeScript errors
- Hook data still flows: check `/api/health` and `/api/debug`

## Art Assets

Sprites go in `client/public/assets/`. If a bead needs sprites that aren't purchased yet, use coloured rectangles as placeholders and note it in the closing comment.

## Context Window Check

If the bead is too large to complete within one context window:

1. Break it into smaller beads using `bd create`
2. Update the original bead noting the split, and close it
3. Do NOT work on any beads
4. Exit cleanly for the next engineer

## If You Get Stuck

1. Block the bead: `bd update <id> --status blocked --add-label needs-info`
2. Add a comment: `bd comments add <id> "Blocked: [reason]"`
3. Move on to the next available bead from `bd ready`, or exit if none

## On Finishing ONE Bead

1. Run `cd server && npm test && cd ../client && npm test` — all pass
2. Run `cd server && npm run build && cd ../client && npm run build` — compiles cleanly
3. **ALWAYS add a closing comment** before closing: `bd comments add <id> "..."`
4. Close it: `bd close <id>`
5. Commit all changes
6. Run `bd sync` to push bead changes
7. **Exit with message: RALPH_DONE**

## Exit Signal

When you complete a bead and are ready for the next engineer, your final message MUST contain:

```
RALPH_DONE
```
