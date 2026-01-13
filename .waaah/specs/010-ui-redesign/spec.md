# WAAAH UI Redesign Specification
**Version:** 1.0 | **Status:** Ready
**Depends On:** None
**Related Workflows:** `/frontend-design`

## 1. Overview

**Problem:** The WAAAH admin dashboard wastes screen real estate, has inconsistent typography sizes (9px-14px), scattered status color definitions, and a cluttered expanded task view. Toast notifications are broken (hidden under modals).

**Users:** Prompt engineers orchestrating multi-agent swarms who need dense, scannable information at a glance.

**Solution:** A polished brutalist redesign that maximizes information density, standardizes typography, unifies the data display, adds smooth animations, and fixes the toast system.

## 2. Integration Path

**How users access this feature:**
- **UI:** Same dashboard URL (`/`) — visual refresh, no route changes
- **Theme:** All 3 themes (Dark, Light, WAAAH) must be updated
- **No new dependencies**

## 3. User Stories

- [x] US-1: As a prompt engineer, I want the header to hide when I expand a task card, so I have maximum screen space for the task details.
- [x] US-2: As a user, I want consistent text sizes throughout the UI, so information is easy to scan.
- [x] US-3: As a user, I want to see Priority, Dependencies, and Source on the task detail view without hunting through tabs.
- [x] US-4: As a user, I want smooth animations when interacting with the UI, so it feels polished and responsive.
- [x] US-5: As a user, I want toast notifications to appear reliably when actions complete or fail.
- [x] US-6: As a user, I want the messenger panel to be clean and readable with proper spacing.

## 4. Requirements

### Functional Requirements

| ID | Requirement |
|----|-------------|
| FR-1 | Header hides with slide-up animation when ExpandedCardView is open |
| FR-2 | Header reappears when ExpandedCardView closes |
| FR-3 | Merge Prompt + Context tabs into unified "Task Details" tab |
| FR-4 | Task Details shows: Title, Full Prompt, Priority, Dependencies, Source, Workspace, Capabilities |
| FR-5 | Toast notifications render at z-index > 100 (above all modals) |
| FR-6 | Add Notification Center dropdown showing recent toast history |
| FR-7 | All tab switches animate with fade/slide transition |
| FR-8 | Message bubbles animate in with staggered delay |
| FR-9 | Status badge color changes animate |
| FR-10 | Sidebar expand/collapse animates smoothly |

### Non-Functional Requirements

| ID | Requirement |
|----|-------------|
| NFR-1 | Typography scale: 11px (compact) / 13px (body) / 15px (heading) |
| NFR-2 | No text smaller than 11px anywhere in the UI |
| NFR-3 | Consistent spacing using 4px grid (p-1, p-2, p-3, p-4, etc.) |
| NFR-4 | All animations use CSS transitions or Tailwind animate classes (no heavy JS animation libs) |
| NFR-5 | Works on viewport widths ≥ 1280px |
| NFR-6 | Maintains brutalist aesthetic: sharp edges, monospace fonts, industrial colors |

## 5. Edge Cases

| Scenario | Behavior |
|----------|----------|
| Very long task title | Truncate with ellipsis, show full on hover tooltip |
| Many dependencies (>5) | Show first 3, "+N more" badge |
| Messenger with 100+ messages | Virtual scroll / lazy load |
| Toast dismissed before animation completes | Cancel animation, remove immediately |
| Network error while task expanded | Show error toast, don't auto-close expanded view |

## 6. Out of Scope

- Mobile responsive layout (desktop only for v1)
- Custom theme creation UI
- Drag-and-drop task reordering
- Keyboard shortcuts (future spec)
- Dark/Light/WAAAH theme color changes (preserve existing palette)

## 7. Success Metrics

| Metric | Target |
|--------|--------|
| Typography consistency | 100% text ≥ 11px |
| Animation coverage | All 5 interaction types animated |
| Toast reliability | 100% toasts visible (not hidden) |
| Build status | Passes `npm run build` |
| Visual regression | Manual theme QA pass |

## 8. Design Direction (per /frontend-design)

**Aesthetic:** Polished Brutalism
- Sharp edges (no rounded corners in WAAAH theme)
- Monospace typography throughout
- High contrast: dark backgrounds, bright accents
- Industrial utility feel: functional over decorative
- Motion: Quick, purposeful transitions (150-300ms)

**Typography Scale:**
```css
--text-compact: 11px;   /* labels, timestamps, badges */
--text-body: 13px;      /* card content, messages */
--text-heading: 15px;   /* section headers, titles */
--text-display: 20px;   /* page title only */
```

**Animation Tokens:**
```css
--duration-fast: 150ms;
--duration-normal: 200ms;
--duration-slow: 300ms;
--ease-out: cubic-bezier(0.33, 1, 0.68, 1);
```

## 9. Implementation Tasks

| ID | Title | Size | Deps | Caps | Verify |
|----|-------|------|------|------|--------|
| T1 | **Typography:** Create typography scale CSS vars + audit all components | M | — | code-writing | `grep -r "text-\[9px\]\|text-\[10px\]" src \| wc -l` returns 0 |
| T2 | **Header:** Hide header when ExpandedCardView opens | S | — | code-writing | Manual: expand task, verify header slides up |
| T3 | **Task Details Tab:** Merge Prompt+Context, add Priority/Deps/Source fields | M | — | code-writing | Manual: open task, verify all fields visible |
| T4 | **Messenger Polish:** Standardize spacing, clean status events, consistent timestamps | M | — | code-writing | Manual: verify message spacing matches spec |
| T5 | **Animation Pass:** Add transitions to tabs, cards, sidebar, badges, messages | L | T2,T3,T4 | code-writing | Manual: verify all 5 interaction types animate |
| T6 | **Toast Fix:** Increase z-index to 100+, verify visibility over modals | S | — | code-writing | Manual: trigger error, verify toast appears over expanded view |
| T7 | **Notification Center:** Add dropdown showing recent toast history | M | T6 | code-writing | Manual: open dropdown, verify history shows |
| T8 | **Theme QA:** Verify all changes work in Dark, Light, and WAAAH themes | S | T1-T7 | test-writing | Manual: toggle all 3 themes, verify no regressions |

## 10. Verification Tasks (E2E)

| ID | Title | Size | Deps | Caps | Verify |
|----|-------|------|------|------|--------|
| V1 | **E2E: Header Hide/Show on Task Expand** | M | T2,T5 | test-writing, code-writing | `pnpm test -- header-visibility.e2e.ts` |
| V2 | **E2E: Toast Visibility** | S | T6 | test-writing, code-writing | `pnpm test -- toast-visibility.e2e.ts` |
| V3 | **E2E: Task Details Tab Fields** | M | T3 | test-writing, code-writing | `pnpm test -- task-details.e2e.ts` |

## 11. Open Questions

| Question | Status | Resolution |
|----------|--------|------------|
| Should animations be disabled for reduced-motion preference? | RESOLVED | Yes, use `prefers-reduced-motion` media query |
| Virtual scroll for long message threads? | RESOLVED | Defer to v2, keep simple scroll for now |

## 12. Files to Modify

| File | Changes |
|------|---------|
| `index.css` | Add typography scale CSS vars, animation tokens |
| `Dashboard.tsx` | Pass `isExpanded` state to header for hide/show |
| `ExpandedCardView.tsx` | Merge tabs, add fields, animation classes |
| `MessageThread.tsx` | Spacing polish, staggered message animation |
| `ToastProvider.tsx` | z-index fix, notification center integration |
| `KanbanBoard.tsx` | Card animation on expand |
| `AgentSidebar.tsx` | Sidebar expand animation |
| `statusColors.ts` | Already centralized (done in prior work) |
