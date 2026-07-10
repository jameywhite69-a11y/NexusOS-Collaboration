# ADR-0001: Platform Core Ownership

**Status:** Accepted

## Decision

NexusOS Core owns shared services. Vertical applications own industry-specific workflows.

## Rationale

This reduces duplication, improves consistency and allows platform improvements to benefit every application.

## Consequences

- StudioOS must gradually migrate local identity, licensing, update and diagnostics concerns to NexusOS.
- New vertical applications must not create duplicate platform services without an approved ADR.
