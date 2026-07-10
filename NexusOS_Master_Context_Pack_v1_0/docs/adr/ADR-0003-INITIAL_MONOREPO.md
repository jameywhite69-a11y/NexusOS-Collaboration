# ADR-0003: Initial Monorepo

**Status:** Proposed

## Decision

Begin consolidation in one private monorepo:

- `apps/nexus-launcher`
- `apps/studioos`
- `services/nexus-core`
- `services/investor-portal`
- `packages/nexus-sdk`
- `docs`
- `infrastructure`

Split repositories later only when independent release cycles or team ownership justify the overhead.

## Rationale

The project currently contains many overlapping ZIP snapshots. A monorepo will make initial consolidation, testing and documentation easier.
