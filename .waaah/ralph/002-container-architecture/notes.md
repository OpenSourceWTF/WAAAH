# WAAAH v2: Container Orchestration Architecture

**Status:** Draft (Paused)
**Created:** 2025-01-13

## Summary

Strategic pivot from MCP-based orchestration to containerized CLI agents.

## Key Decision

| Approach | Role |
|----------|------|
| **Containerized CLIs** | Primary orchestration (Claude Code, Gemini CLI, Codex) |
| **MCP Server** | Secondary - manual/interactive use in IDEs |

## Architecture

```
Dashboard → Orchestrator → Agent Containers → Shared Volume
                              ↓
                         Auto-Approve → Merge
```

## Core Components

1. **Agent Container Images** - One per CLI agent type
2. **Orchestrator** - Watches queue, spawns containers, handles completion
3. **Auto-Approve** - Tests pass + coverage ≥90% + lint clean → auto-merge
4. **Dashboard** - Task creation, review (only when auto-approve fails)

## Simplified Flow

1. Human creates task → `/tasks/pending/`
2. Orchestrator spawns container
3. Agent works in worktree, commits `[done]`
4. Container exits
5. Orchestrator runs auto-approve
6. If pass → merge; If fail → human review

## Next Steps (When Resumed)

- [ ] Create `011-container-orchestration` spec
- [ ] Build base agent Docker image
- [ ] Build orchestrator service
- [ ] Update dashboard for container status
- [ ] Deprecate orc-agent workflow

## Related

- [Gap Analysis](./001-orc-gap-analysis/progress.md)
- [Vibe Kanban comparison](https://github.com/BloopAI/vibe-kanban)
