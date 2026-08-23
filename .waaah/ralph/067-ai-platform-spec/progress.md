# Ralph Session 067: AI-Centric Development Platform Spec

**Task**: Compare WAAAH and VibeKanban to user requirements and spec next-generation AI-centric development platform  
**Type**: Specs  
**Started**: 2026-01-13T22:24

## Criteria
| Criterion | Weight | Definition |
|-----------|--------|------------|
| clarity | 1x | Zero ambiguity in spec, clear architecture |
| completeness | 1x | All user requirements addressed |
| correctness | 1x | Technical feasibility validated |

---

## Iteration 1

**Original Task:** Compare WAAAH and VibeKanban to requirements, spec next-gen AI-centric development platform with: server + MongoDB, Docker-based agent isolation, Claude SDK integration, spec/task/prompt organization, session management.

**Focus this iteration:** Deep research and requirements gap analysis

### Decision Log
- **Why this approach?**: Systematic comparison of existing platforms against requirements before proposing new architecture
- **Alternates considered**: Building on VibeKanban (Rust, less familiar), building entirely new (waste existing WAAAH work)

### Research Findings

#### Claude Agent SDK (TypeScript) - CONFIRMED
- **Package**: `@anthropic-ai/claude-agent-sdk` (NOT "v2" - single current version)
- **Key Capabilities**:
  - `query()` - Async generator streaming messages from Claude Code
  - `permissionMode: 'bypassPermissions'` - Full autonomous operation
  - `sandbox.enabled` - Container-like filesystem/network isolation
  - MCP server integration via `createSdkMcpServer()`
  - Subagent definitions with custom prompts/tools
- **Architecture**: Wraps local Claude Code CLI programmatically
- **Ideal for**: Programmatic agent sessions, automated workflows

#### VibeKanban
- **Stack**: Rust backend + Svelte frontend + SQLite
- **Strengths**:
  - Multiple agent support (Claude, Codex, Gemini, Amp)
  - Git worktree isolation per task
  - Parallel/sequential execution
  - Centralized MCP config management
  - Remote SSH deployment
- **Weaknesses**:
  - Kanban-centric (task-sized, not story-sized)
  - No spec/research spike organization
  - No iterative refinement loop
  - No session backup/forking
  - No message queue communication

#### WAAAH V7
- **Stack**: TypeScript (Node) + React + SQLite + MCP + Socket.io
- **Strengths**:
  - Spec-driven workflow (story-sized)
  - Iterative refinement (Ralph loop)
  - Real-time telemetry dashboard
  - Container-Per-Task pattern researched
  - MCP-native communication
  - Task dependencies and scheduling
- **Weaknesses**:
  - Long-poll MCP less reliable than Claude SDK direct
  - No Docker isolation implemented (research only)
  - No session forking/backup
  - No MongoDB (SQLite)

---

## User Requirements Analysis

| Requirement | VibeKanban | WAAAH V7 | Gap/Action |
|-------------|------------|----------|------------|
| Story-sized specs (not Kanban tasks) | ❌ Kanban-only | ✅ Spec-driven | WAAAH model preferred |
| Iterative self-improvement loop | ❌ None | ✅ Ralph pattern | WAAAH model preferred |
| Context session management | ❌ None | ⚠️ Basic | Need: Fork, backup, restore |
| Claude SDK for local CLI | ❌ CLI spawn | ❌ MCP long-poll | Switch to Claude Agent SDK |
| Docker-based isolation | ❌ Git worktree | ⚠️ Research only | Implement Container-Per-Task |
| Programmatic GitHub checkout | ⚠️ Manual | ⚠️ Manual | Need: Automated repo provisioning |
| Organize specs/research/tasks | ❌ Tasks only | ✅ Specs dir | Extend with research spikes |
| Prompt management | ❌ None | ⚠️ Workflow files | Need: First-class prompts |
| Fork/backup Claude sessions | ❌ None | ❌ None | Need: Session persistence outside Docker |
| Message queue communication | ❌ None | ✅ Socket.io | Existing or extend |
| Track spec progress | ❌ None | ✅ Ralph scoring | Existing |
| MongoDB over SQLite | ❌ SQLite | ❌ SQLite | Architecture change |

---

## Execution Log
- **Research**: Brave search for Claude SDK, VibeKanban, session storage
- **Read**: Claude Agent SDK TypeScript V2 Preview docs (CORRECTED - V2 exists!)
- **Read**: DeepWiki session management deep dive
- **Read**: VibeKanban architecture (Rust, git2, worktrees)
- **Read**: WAAAH V7 Knowledge Item artifacts (core protocol, topology)
- **Analysis**: Comprehensive gap analysis

### Key Discoveries

1. **Claude SDK V2 EXISTS**: `unstable_v2_createSession()`, `unstable_v2_resumeSession()` - simpler than V1
2. **Session Storage**: `~/.claude/sessions.db` (SQLite) - can be volume-mounted for Docker backup
3. **Session Forking**: V1 only (not in V2 preview yet)
4. **VibeKanban**: Rust + SQLite + React/Vite, 9 agent executors, git worktree isolation
5. **WAAAH V7**: MCP long-poll, Socket.io, 30min staleness, worktree isolation

---

## Iteration 1 Score

| Criterion | Score | Evidence |
|-----------|-------|----------|
| clarity | 8/10 | "Comprehensive deep dive completed, architecture diagram drafted, but some implementation details TBD" |
| completeness | 7/10 | "All major topics researched (SDK V2, session storage, VibeKanban, WAAAH), but user questions on DB/runtime need confirmation" |
| correctness | 9/10 | "Corrected initial Claude SDK error, verified session.db location, cross-referenced multiple sources" |

**Total**: 24/30 - Awaiting user feedback on open questions

---

## Next Iteration Focus
1. Confirm user's decisions on: MongoDB vs PostgreSQL, Docker Compose, new project vs migrate
2. Draft detailed `spec.md` with component interfaces
3. Define session backup/fork workflow in detail
