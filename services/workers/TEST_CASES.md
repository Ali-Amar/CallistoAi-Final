# Callisto Workers — Test Cases (51)

This document enumerates the current test cases for `services/workers`.

## Jenkins Client (14)

1. Triggers a build with parameters and CSRF crumb handling.
2. Returns `null` when a build is not found.
3. Parses queue item status and tolerates transient `404` responses.
4. Reports health when Jenkins responds successfully.
5. Returns a completed build status from polling.
6. Triggers a build without parameters using the `/build` endpoint.
7. Continues when CSRF crumb issuer is unavailable.
8. Includes a token in the form body when provided.
9. Returns queue status with a build number when the executable is present.
10. Returns safe defaults on queue item `500` errors.
11. Polling returns when the build is completed.
12. Polling times out when the build never completes.
13. Returns `null` for test reports when the report endpoint is missing.
14. Parses totals from a test report payload.

## Build Worker (15)

15. Skips builds when an upstream decision indicates a cache hit.
16. Records a processing error when decision making fails.
17. Computes a build decision including cache and environment hints.
18. Aggregates worker health from component checks.
19. Marks the worker unhealthy when only one dependency is available.
20. Decision includes expected hints for production + high priority.
21. Decision includes expected hints for production + normal priority.
22. Decision includes expected hints for staging + high priority.
23. Decision includes expected hints for staging + default priority.
24. Health is healthy when all components pass.
25. Health is degraded when one component fails.
26. Health is unhealthy when two components fail.
27. Computes average processing time as an integer mean.
28. Start connects and subscribes the consumer.
29. Stop disconnects services when the worker is running.

## Build Worker Integration Flow (3)

30. Completes a cached build skip path end-to-end.
31. Captures a processing failure and records audit telemetry.
32. Stores build and event results through the bridge when requested.

## MCP Bridge (7)

33. Makes a build decision using cache and dependency lookups.
34. Skips work when cache is warm.
35. Falls back to safe defaults when bridge calls fail.
36. Stores build results with normalized defaults.
37. Publishes build events.
38. Returns build instructions text.
39. Returns a safe default instructions string when unavailable.

## Deploy Worker Simple (4)

40. Starts the consumer on the configured deploy topic.
41. Processes a deploy task and publishes the result payload.
42. Skips empty deploy messages without publishing.
43. Disconnects the consumer when stopped.

## Integration Worker (4)

44. Subscribes to the integration topic and dispatches parsed messages.
45. Logs and ignores malformed integration messages.
46. Does not start twice once running.
47. Disconnects all components on stop.

## Sanity (1)

48. Runs a basic smoke assertion.

## Additional Behavior Checks (3)

49. Builds without parameters use the correct Jenkins endpoint form.
50. Queue status parsing behaves safely across common failure modes.
51. Worker start does not leave periodic timers running.

