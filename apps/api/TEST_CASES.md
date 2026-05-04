# Callisto API — Test Cases (49)

This document enumerates the current test cases for `apps/api`.

## Architecture Detector (14)

1. Detects an architecture report from dependency signals and returns reasoning.
2. Falls back to a baseline architecture when no strong signals are present.
3. Returns an inventory of available deployment strategies.
4. Parses a persisted architecture report from storage records.
5. Strategy inventory is consistent and contains multiple distinct architectures.
6. Detects an architecture for a `package.json`-based project.
7. Detects an architecture for a `requirements.txt`-based project.
8. Detects an architecture for a `pom.xml`-based project.
9. Defaults to a safe baseline when no files are present.
10. Parses a stored report when optional fields are missing.
11. Returns `null` when no report exists for a project.
12. Returns `null` when stored JSON fields are malformed.
13. Normalizes stored confidence values when integer objects are returned.
14. Produces a valid report even when the reasoning provider fails.

## Code Graph (18)

15. Detects a language profile and basic project metadata from a TypeScript project.
16. Scans a project and detects dependency cycles.
17. Sorts a dependency chain in topological order.
18. Parses stored graph records from storage.
19. Produces a readable summary text for downstream consumers.
20. Returns an “unknown-ish” language profile for an empty directory.
21. Detects package manager from `package.json`.
22. Detects package manager from `requirements.txt`.
23. Detects package manager from `pom.xml`.
24. Detects package manager from `go.mod`.
25. Detects package manager from `Cargo.toml`.
26. Detects package manager from `composer.json`.
27. Detects package manager from `Gemfile`.
28. Detects package manager from `Package.swift`.
29. Supports mixed-language projects and computes percentages.
30. Scans a project that has no recognized source files without failing.
31. Builds edges from source imports and require calls.
32. Marks non-relative imports as external dependencies.

## Health Routes (11)

33. Imports the health router module successfully.
34. Returns the full health payload at `/api/health/`.
35. Returns degraded health at `/api/health/` when Redis is down.
36. Returns unhealthy health when the root health handler throws.
37. Responds to `/api/health/ready` with the expected payload.
38. Responds to `/api/health/live` with the expected payload.
39. Returns `200` when all services are healthy (integration).
40. Returns `503` when at least one service is unhealthy (integration).
41. Ready probe returns `200` when ready (integration).
42. Ready probe returns `503` when not ready (integration).
43. Live probe always returns `200` (integration).

## Integration Sanity (1)

44. Runs an integration smoke test.

## Additional Coverage Checks (5)

45. DetectLanguages returns a non-empty framework list when common dependencies are present.
46. DetectLanguages includes a Node.js runtime string when the project specifies a Node engine.
47. ScanProject returns at least one internal edge for local import chains.
48. ScanProject correctly marks non-relative imports as external dependencies.
49. DetectArchitecture returns a non-empty architecture label for dependency-driven projects.

