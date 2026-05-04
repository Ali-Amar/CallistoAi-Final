# API Test Plan

## Unit
- [code-graph.service.test.ts](unit/code-graph.service.test.ts) covers language detection, graph construction, cycle detection, topological ordering, and persisted graph parsing.
- [architecture-detector.service.test.ts](unit/architecture-detector.service.test.ts) covers architecture scoring, fallback behavior, report parsing, and deployment strategy selection.

## Integration
- [users.routes.integration.test.ts](integration/users.routes.integration.test.ts) covers registration, login, profile, password, preferences, activity listing, and error handling through the HTTP layer.