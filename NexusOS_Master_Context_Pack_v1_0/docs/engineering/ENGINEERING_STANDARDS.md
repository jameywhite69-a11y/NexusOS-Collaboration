# Engineering Standards

## Required for every accepted change

- Clear issue or task
- Small, reviewable diff
- Tests for behavior
- Updated documentation
- No secrets committed
- Validation commands provided
- Commit message provided
- Architecture decision recorded when platform-wide

## Versioning

Use semantic versioning after the canonical repository is established.

## Branching

- `main`: protected, releasable
- `develop`: optional integration branch
- `feature/<name>`: focused feature
- `fix/<name>`: focused defect
- `docs/<name>`: documentation

## Definition of done

A task is not complete because code was generated. It is complete only when:

1. Files exist in the canonical repository.
2. Dependencies install.
3. Tests pass.
4. The feature is demonstrated.
5. Documentation is current.
6. Changes are committed.
