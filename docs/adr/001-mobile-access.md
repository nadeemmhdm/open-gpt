# ADR-001: Mobile access to Open GPT

**Status:** Proposed  
**Date:** 2026-12-27  
**Deciders:** Nadeem

## Context
Models run in the browser. `DesktopOnlyScreen` currently blocks some devices, so those visitors cannot use anything, including instant replies, math and web search, which need no model.

## Options
| Option | Complexity | Pros | Cons |
|---|---|---|---|
| A. Keep the block | None | No crashes from model memory use | Phone users get nothing |
| B. Lite mode: no model on phones | Medium | Instant replies, math and search work | No free-form answers |
| C. Smallest model on phones | High | Full chat | Large download, memory crashes likely on low-end phones |

## Decision
Proposed: B first. Offer C later as an opt-in after testing on real devices.

## Consequences
- The pipeline must answer clearly when no model is loaded.
- The layout needs checking at 320px width and 200% zoom.

## Actions
- [ ] Replace the block with a lite-mode notice
- [ ] Test on Android Chrome and iOS Safari
