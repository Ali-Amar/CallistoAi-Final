# Worker Test Plan

## Unit
- [mcp-worker-integration.test.ts](unit/mcp-worker-integration.test.ts) covers MCP request payloads, decision fallbacks, and result publishing helpers.
- [JenkinsClient.test.ts](unit/JenkinsClient.test.ts) covers build triggering, queue polling, build status parsing, health checks, and queue fallback logic.
- [BuildWorker.test.ts](unit/BuildWorker.test.ts) covers agent decision scoring and worker health aggregation.

## Integration
- [build-worker.integration.test.ts](integration/build-worker.integration.test.ts) covers build task processing, skip-flow publishing, and error handling across the worker orchestration path.