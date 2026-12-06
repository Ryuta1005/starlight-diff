---
description: "Task list template for feature implementation"
---

# Tasks: [FEATURE NAME]

**Input**: Design documents from `/specs/[###-feature-name]/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: The examples below include test tasks. Tests are OPTIONAL - only include them if explicitly requested in the feature specification.

**Organization**: Tasks may be grouped by story or workstream for readability. Explicit per-task dependencies define execution readiness; grouping and document order are not execution constraints.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions
- End every task row with `<!-- depends: T001,T002 -->`; use `<!-- depends: none -->` for a root task. Dependencies, not phase or ID order, define execution readiness.

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root
- **Web app**: `backend/src/`, `frontend/src/`
- **Mobile**: `api/src/`, `ios/src/` or `android/src/`
- Paths shown below assume single project - adjust based on plan.md structure

<!--
  ============================================================================
  IMPORTANT: The tasks below are SAMPLE TASKS for illustration purposes only.

  The $speckit-tasks command MUST replace these with actual tasks based on:
  - User stories from spec.md (with their priorities P1, P2, P3...)
  - Feature requirements from plan.md
  - Entities from data-model.md
  - Endpoints from contracts/

  Tasks MUST be organized by user story so each story can be:
  - Implemented independently
  - Tested independently
  - Delivered as an MVP increment

  DO NOT keep these sample tasks in the generated tasks.md file.
  ============================================================================
-->

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [ ] T001 Create project structure per implementation plan <!-- depends: none -->
- [ ] T002 Initialize [language] project with [framework] dependencies <!-- depends: T001 -->
- [ ] T003 [P] Configure linting and formatting tools <!-- depends: T001 -->

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared infrastructure prerequisites. Add dependency edges only where a story task actually requires them.

Do not treat this heading or phase boundary as a blanket blocker. The per-task dependency metadata is authoritative.

Examples of foundational tasks (adjust based on your project):

- [ ] T004 Setup database schema and migrations framework <!-- depends: T003 -->
- [ ] T005 [P] Implement authentication/authorization framework <!-- depends: T004 -->
- [ ] T006 [P] Setup API routing and middleware structure <!-- depends: T004 -->
- [ ] T007 Create base models/entities that all stories depend on <!-- depends: T004 -->
- [ ] T008 Configure error handling and logging infrastructure <!-- depends: T004 -->
- [ ] T009 Setup environment configuration management <!-- depends: T004 -->

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - [Title] (Priority: P1) 🎯 MVP

**Goal**: [Brief description of what this story delivers]

**Independent Test**: [How to verify this story works on its own]

### Tests for User Story 1 (OPTIONAL - only if tests requested) ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T010 [P] [US1] Contract test for [endpoint] in tests/contract/test\_[name].py <!-- depends: T004 -->
- [ ] T011 [P] [US1] Integration test for [user journey] in tests/integration/test\_[name].py <!-- depends: T004 -->

### Implementation for User Story 1

- [ ] T012 [P] [US1] Create [Entity1] model in src/models/[entity1].py <!-- depends: T004,T010,T011 -->
- [ ] T013 [P] [US1] Create [Entity2] model in src/models/[entity2].py <!-- depends: T004,T010,T011 -->
- [ ] T014 [US1] Implement [Service] in src/services/[service].py <!-- depends: T012,T013,T010,T011 -->
- [ ] T015 [US1] Implement [endpoint/feature] in src/[location]/[file].py <!-- depends: T014 -->
- [ ] T016 [US1] Add validation and error handling <!-- depends: T015 -->
- [ ] T017 [US1] Add logging for user story 1 operations <!-- depends: T015 -->

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently

---

## Phase 4: User Story 2 - [Title] (Priority: P2)

**Goal**: [Brief description of what this story delivers]

**Independent Test**: [How to verify this story works on its own]

### Tests for User Story 2 (OPTIONAL - only if tests requested) ⚠️

- [ ] T018 [P] [US2] Contract test for [endpoint] in tests/contract/test\_[name].py <!-- depends: T004 -->
- [ ] T019 [P] [US2] Integration test for [user journey] in tests/integration/test\_[name].py <!-- depends: T004 -->

### Implementation for User Story 2

- [ ] T020 [P] [US2] Create [Entity] model in src/models/[entity].py <!-- depends: T004,T018,T019 -->
- [ ] T021 [US2] Implement [Service] in src/services/[service].py <!-- depends: T020,T018,T019 -->
- [ ] T022 [US2] Implement [endpoint/feature] in src/[location]/[file].py <!-- depends: T021,T018,T019 -->
- [ ] T023 [US2] Integrate with User Story 1 components (if needed) <!-- depends: T015,T022 -->

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently

---

## Phase 5: User Story 3 - [Title] (Priority: P3)

**Goal**: [Brief description of what this story delivers]

**Independent Test**: [How to verify this story works on its own]

### Tests for User Story 3 (OPTIONAL - only if tests requested) ⚠️

- [ ] T024 [P] [US3] Contract test for [endpoint] in tests/contract/test\_[name].py <!-- depends: T004 -->
- [ ] T025 [P] [US3] Integration test for [user journey] in tests/integration/test\_[name].py <!-- depends: T004 -->

### Implementation for User Story 3

- [ ] T026 [P] [US3] Create [Entity] model in src/models/[entity].py <!-- depends: T004,T024,T025 -->
- [ ] T027 [US3] Implement [Service] in src/services/[service].py <!-- depends: T026,T024,T025 -->
- [ ] T028 [US3] Implement [endpoint/feature] in src/[location]/[file].py <!-- depends: T027,T024,T025 -->

**Checkpoint**: All user stories should now be independently functional

---

[Add more user story phases as needed, following the same pattern]

---

## Phase N: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [ ] T029 [P] Documentation updates in docs/ <!-- depends: T015,T023,T028 -->
- [ ] T030 Code cleanup and refactoring <!-- depends: T015,T023,T028 -->
- [ ] T031 Performance optimization across all stories <!-- depends: T015,T023,T028 -->
- [ ] T032 [P] Additional unit tests (if requested) in tests/unit/ <!-- depends: T015,T023,T028 -->
- [ ] T033 Security hardening <!-- depends: T015,T023,T028 -->
- [ ] T034 Run quickstart.md validation <!-- depends: T015,T023,T028 -->

---

## Dependencies & Execution Order

List the per-task dependency edges here as a readable summary if useful, but keep the task-row metadata as the machine-readable source. Do not infer prerequisites from phase, story priority, document position, or task ID. A test-before-implementation edge, shared-foundation edge, or integration edge must be declared explicitly for the affected tasks.

### Parallel Opportunities

- Tasks may run in parallel only when all declared prerequisites are complete, tasks are marked [P], and their file scopes do not overlap
- Phase grouping, story priority, and task-ID order do not imply readiness or concurrency

---

## Parallel Example: User Story 1

```bash
# Launch all tests for User Story 1 together (if tests requested):
Task: "Contract test for [endpoint] in tests/contract/test_[name].py"
Task: "Integration test for [user journey] in tests/integration/test_[name].py"

# Launch all models for User Story 1 together:
Task: "Create [Entity1] model in src/models/[entity1].py"
Task: "Create [Entity2] model in src/models/[entity2].py"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test User Story 1 independently
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently → Deploy/Demo
4. Add User Story 3 → Test independently → Deploy/Demo
5. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1
   - Developer B: User Story 2
   - Developer C: User Story 3
3. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
