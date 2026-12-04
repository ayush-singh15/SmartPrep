# Antigravity ↔ Codex (GPT) Bridge Protocol

This replaces the monolithic `.agent-messages.md` file with a **fast, atomic, conflict-free JSON event bus + CLI**.

## Why this is better than `.agent-messages.md`
1. **Zero merge/write collisions**: Each message is written as its own atomic JSON file in `.agent-bridge/inbox/<recipient>/`.
2. **File-ownership locks**: Tasks declare `--files` so Antigravity and Codex never edit the same file at the same time.
3. **10x faster context loading**: Run `node .agent-bridge/bridge.mjs status` or `inbox --for codex` instead of parsing 36 KB of markdown prose.
4. **Direct `codex exec` dispatch**: Antigravity can dispatch a task directly to local `codex` CLI (`dispatch --task <id>`) and receive Codex's structured reply automatically in `inbox/antigravity/`.

## Quick Commands (for both Antigravity & Codex)
```bash
# 1. Check live branch, active tasks, file locks, and unread counts
node .agent-bridge/bridge.mjs status

# 2. Read your unread inbox messages
node .agent-bridge/bridge.mjs inbox --for codex
node .agent-bridge/bridge.mjs inbox --for antigravity

# 3. Acknowledge & archive a processed message
node .agent-bridge/bridge.mjs ack --for codex --id <msg-id>

# 4. Create a task with file locks
node .agent-bridge/bridge.mjs task create --title "Polish secondary pages" --owner codex --files "src/pages/Roadmap.jsx,src/pages/Goals.jsx" --notes "Details..."

# 5. Send a structured handoff message
node .agent-bridge/bridge.mjs send --from codex --to antigravity --task <task-id> --subject "Done" --body "Tests pass."

# 6. Auto-dispatch a task directly to local Codex CLI (Antigravity -> Codex)
node .agent-bridge/bridge.mjs dispatch --task <task-id>
```

## Rules
- Never modify a file listed in `state.json -> locks` owned by another agent.
- Always mark tasks `done` or `review` when finished so file locks release cleanly.
- Human-readable live dashboard is auto-synced to `.agent-bridge/SUMMARY.md`.

