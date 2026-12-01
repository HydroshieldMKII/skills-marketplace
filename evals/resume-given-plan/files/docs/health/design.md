# Health endpoint

## Problem and goal
Load balancers need a cheap liveness check.

## Acceptance criteria
- GET /health returns 200 with `{"status":"ok"}`.
- Any other method on /health returns 405.

## Design
Handle /health in `createServer` in server.js, before the 404 fallback. No new module.

## Detailed Implementation Plan

### Phase 1: endpoint and tests
Depends on: none
Files: server.js, server.test.js
- In `createServer`, when `req.url === "/health"`: GET answers 200 `{"status":"ok"}`, other methods 405 `{"error":"method not allowed"}`.
- Add one test per acceptance criterion to server.test.js.
- Check: `npm test` passes.
