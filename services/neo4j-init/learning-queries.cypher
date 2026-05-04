/**
 * Learning Queries for CallistoAI GraphRAG
 * 
 * This file contains useful Cypher queries for retrieving knowledge
 * from the graph database. These can be used by the AI to learn from
 * past builds, find patterns, and make recommendations.
 * 
 * Usage:
 * These queries can be executed via the MCP server's search_knowledge_graph tool
 * or directly in Neo4j Browser.
 */

// ============================================================================
// PIPELINE & BUILD INSTRUCTIONS QUERIES
// ============================================================================

// Q1: Get pipeline instructions for a specific project type
// Parameters: $projectType (e.g., 'nodejs', 'typescript', 'python', 'java', 'go')
MATCH (pi:PipelineInstruction {projectType: $projectType})
OPTIONAL MATCH (pi)-[:HAS_STAGE]->(s:Stage)
RETURN pi, collect(s) as stages
ORDER BY s.order;

// Q2: Get all stages for a pipeline in order
// Parameters: $pipelineId (e.g., 'pipeline:nodejs')
MATCH (pi:PipelineInstruction {id: $pipelineId})-[r:HAS_STAGE]->(s:Stage)
RETURN s.name, s.command, s.description, s.timeout, s.optional
ORDER BY r.order;

// Q3: Find pipeline by detected file pattern
// Parameters: $pattern (e.g., 'package.json')
MATCH (fp:FilePattern {pattern: $pattern})<-[:DETECTED_BY]-(pt:ProjectType)-[:USES_PIPELINE]->(pi:PipelineInstruction)
RETURN pt.name as projectType, pi.id as pipelineId, pi.buildCommand, pi.testCommand;

// Q4: Get required credentials for a project type
// Parameters: $projectType
MATCH (pi:PipelineInstruction {projectType: $projectType})
RETURN pi.requiredCredentials as requiredCredentials,
       pi.buildCommand as buildCommand,
       pi.testCommand as testCommand;

// ============================================================================
// ERROR PATTERN & RESOLUTION QUERIES
// ============================================================================

// Q5: Find resolution for an error message
// Parameters: $errorMessage (partial match)
MATCH (ep:ErrorPattern)
WHERE ep.pattern CONTAINS $errorMessage OR ep.message CONTAINS $errorMessage
MATCH (ep)-[:RESOLVED_BY]->(r:Resolution)
RETURN ep.pattern, ep.errorCode, r.name, r.description, r.steps, r.automated, r.successRate
ORDER BY r.successRate DESC;

// Q6: Get error patterns by category
// Parameters: $categoryName (e.g., 'Dependency Errors', 'Docker Errors')
MATCH (ec:ErrorCategory {name: $categoryName})<-[:IN_CATEGORY]-(ep:ErrorPattern)
OPTIONAL MATCH (ep)-[:RESOLVED_BY]->(r:Resolution)
RETURN ep.pattern, ep.errorCode, ep.language, collect(r.name) as resolutions;

// Q7: Find similar errors to a given pattern
// Parameters: $language, $buildTool
MATCH (ep:ErrorPattern {language: $language, buildTool: $buildTool})
RETURN ep.pattern, ep.errorCode, ep.message, ep.frequency;

// Q8: Get resolution chain (primary + fallbacks)
// Parameters: $errorPattern (pattern string)
MATCH (ep:ErrorPattern)
WHERE ep.pattern CONTAINS $errorPattern
MATCH (ep)-[:RESOLVED_BY]->(r1:Resolution)
OPTIONAL MATCH (r1)-[:FALLBACK_TO*]->(r2:Resolution)
RETURN ep.pattern, r1.name as primaryResolution, r1.steps, 
       collect(r2.name) as fallbackResolutions;

// Q9: Find highest success rate resolutions
MATCH (r:Resolution)
WHERE r.automated = true
RETURN r.name, r.description, r.successRate, r.averageTime
ORDER BY r.successRate DESC
LIMIT 10;

// ============================================================================
// PROJECT DETECTION QUERIES
// ============================================================================

// Q10: Detect project type from files
// Parameters: $files (list of file names found in repo)
MATCH (fp:FilePattern)<-[r:DETECTED_BY]-(pt:ProjectType)
WHERE fp.pattern IN $files
WITH pt, SUM(r.weight) as totalWeight
RETURN pt.name, pt.language, totalWeight
ORDER BY totalWeight DESC
LIMIT 3;

// Q11: Get file patterns for project type detection
// Parameters: $projectType
MATCH (pt:ProjectType {name: $projectType})-[:DETECTED_BY]->(fp:FilePattern)
RETURN fp.pattern, fp.matchType, fp.weight, fp.required
ORDER BY fp.weight DESC;

// Q12: Get default Docker base image for project type
// Parameters: $language
MATCH (pt:ProjectType {language: $language})
RETURN pt.name, pt.defaultDockerBase, pt.defaultBuildCommand, pt.defaultTestCommand;

// ============================================================================
// BUILD HISTORY & ANALYTICS QUERIES
// ============================================================================

// Q13: Get build history for a service
// Parameters: $serviceName
MATCH (s:Service {name: $serviceName})<-[:BUILT_FROM]-(b:Build)
RETURN b.taskId, b.status, b.timestamp, b.duration, b.commitHash
ORDER BY b.timestamp DESC
LIMIT 20;

// Q14: Get recent build failures with error analysis
MATCH (b:Build {status: 'failed'})-[:HAS_ERROR]->(e:Error)
RETURN b.serviceName, b.taskId, e.message, e.type, b.timestamp
ORDER BY b.timestamp DESC
LIMIT 10;

// Q15: Find services with most failures
MATCH (s:Service)<-[:BUILT_FROM]-(b:Build {status: 'failed'})
WITH s.name as service, count(b) as failCount
RETURN service, failCount
ORDER BY failCount DESC
LIMIT 10;

// Q16: Get success rate per service
MATCH (s:Service)<-[:BUILT_FROM]-(b:Build)
WITH s.name as service, 
     count(b) as totalBuilds,
     sum(CASE WHEN b.status = 'success' THEN 1 ELSE 0 END) as successBuilds
RETURN service, totalBuilds, successBuilds, 
       round(100.0 * successBuilds / totalBuilds, 1) as successRate
ORDER BY successRate DESC;

// Q17: Find flaky builds (alternate success/failure)
MATCH (s:Service)<-[:BUILT_FROM]-(b1:Build)
MATCH (s)<-[:BUILT_FROM]-(b2:Build)
WHERE b1.timestamp < b2.timestamp
  AND b1.status <> b2.status
  AND duration.between(b1.timestamp, b2.timestamp).days < 1
RETURN s.name, count(*) as flakeCount
ORDER BY flakeCount DESC
LIMIT 5;

// ============================================================================
// DEPENDENCY ANALYSIS QUERIES
// ============================================================================

// Q18: Get service dependencies (what does this service depend on?)
// Parameters: $serviceName
MATCH (s:Service {name: $serviceName})-[:DEPENDS_ON]->(dep:Service)
RETURN dep.name, dep.type, dep.version;

// Q19: Get reverse dependencies (what depends on this service?)
// Parameters: $serviceName
MATCH (dep:Service)-[:DEPENDS_ON]->(s:Service {name: $serviceName})
RETURN dep.name, dep.type, dep.version;

// Q20: Find circular dependencies
MATCH path = (s:Service)-[:DEPENDS_ON*2..5]->(s)
RETURN [node in nodes(path) | node.name] as circularPath
LIMIT 10;

// Q21: Get full dependency chain
// Parameters: $serviceName
MATCH path = (s:Service {name: $serviceName})-[:DEPENDS_ON*1..5]->(dep:Service)
RETURN [node in nodes(path) | node.name] as dependencyChain;

// Q22: Find impact of service change (what would be affected?)
// Parameters: $serviceName
MATCH (changed:Service {name: $serviceName})
MATCH (affected:Service)-[:DEPENDS_ON*]->(changed)
RETURN affected.name, length((affected)-[:DEPENDS_ON*]->(changed)) as depth
ORDER BY depth;

// ============================================================================
// DEPLOYMENT & ENVIRONMENT QUERIES
// ============================================================================

// Q23: Get deployment history
// Parameters: $serviceName
MATCH (s:Service {name: $serviceName})-[:DEPLOYED_TO]->(e:Environment)
MATCH (d:Deployment)-[:DEPLOYS]->(s)
RETURN e.name, d.timestamp, d.status, d.version
ORDER BY d.timestamp DESC
LIMIT 10;

// Q24: Get services deployed to environment
// Parameters: $environmentName
MATCH (e:Environment {name: $environmentName})<-[:DEPLOYED_TO]-(s:Service)
RETURN s.name, s.type, s.version, s.status;

// Q25: Compare environments
MATCH (dev:Environment {name: 'development'})<-[:DEPLOYED_TO]-(s:Service)
OPTIONAL MATCH (s)-[:DEPLOYED_TO]->(prod:Environment {name: 'production'})
RETURN s.name, 
       CASE WHEN dev IS NOT NULL THEN 'yes' ELSE 'no' END as inDev,
       CASE WHEN prod IS NOT NULL THEN 'yes' ELSE 'no' END as inProd;

// ============================================================================
// KNOWLEDGE SEARCH QUERIES
// ============================================================================

// Q26: Fulltext search across all knowledge
// Parameters: $searchTerm
CALL db.index.fulltext.queryNodes('searchIndex', $searchTerm) YIELD node, score
RETURN labels(node)[0] as type, node.name, node.id, score
ORDER BY score DESC
LIMIT 20;

// Q27: Find related knowledge for error
// Parameters: $errorPattern
MATCH (ep:ErrorPattern)
WHERE ep.pattern CONTAINS $errorPattern
MATCH (ep)-[:IN_CATEGORY]->(cat:ErrorCategory)
MATCH (ep)-[:RESOLVED_BY]->(res:Resolution)
RETURN ep.pattern, ep.message, cat.name as category, 
       collect({resolution: res.name, steps: res.steps}) as resolutions;

// Q28: Get build recommendations for new project
// Parameters: $projectType
MATCH (pt:ProjectType {name: $projectType})-[:USES_PIPELINE]->(pi:PipelineInstruction)
MATCH (pi)-[:HAS_STAGE]->(s:Stage)
WITH pi, s ORDER BY s.order
RETURN pi.description,
       collect({stage: s.name, command: s.command, timeout: s.timeout}) as stages,
       pi.requiredCredentials as credentials;

// ============================================================================
// AGGREGATION & METRICS QUERIES
// ============================================================================

// Q29: Get overall system health metrics
MATCH (s:Service)
OPTIONAL MATCH (s)<-[:BUILT_FROM]-(b:Build)
WITH s.name as service, s.status as serviceStatus,
     count(b) as builds,
     sum(CASE WHEN b.status = 'success' THEN 1 ELSE 0 END) as successful
RETURN service, serviceStatus, builds, successful,
       CASE WHEN builds > 0 THEN round(100.0 * successful / builds, 1) ELSE 0 END as successRate;

// Q30: Get most common error types
MATCH (ep:ErrorPattern)<-[:HAS_ERROR_PATTERN]-(b:Build)
RETURN ep.pattern, ep.errorCode, count(*) as occurrences
ORDER BY occurrences DESC
LIMIT 10;

// Q31: Get average build duration by service
MATCH (s:Service)<-[:BUILT_FROM]-(b:Build)
WHERE b.duration IS NOT NULL
RETURN s.name, 
       avg(b.duration) as avgDuration,
       min(b.duration) as minDuration,
       max(b.duration) as maxDuration,
       count(b) as buildCount;

// Q32: Get error resolution effectiveness
MATCH (ep:ErrorPattern)-[:RESOLVED_BY]->(r:Resolution)
OPTIONAL MATCH (b:Build)-[:USED_RESOLUTION]->(r)
WITH r.name as resolution, r.successRate as predictedRate,
     count(b) as timesUsed,
     sum(CASE WHEN b.status = 'success' THEN 1 ELSE 0 END) as actualSuccess
RETURN resolution, predictedRate, timesUsed,
       CASE WHEN timesUsed > 0 THEN round(100.0 * actualSuccess / timesUsed, 1) ELSE null END as actualRate;

// ============================================================================
// AI LEARNING QUERIES
// ============================================================================

// Q33: Learn from successful builds (what worked?)
MATCH (b:Build {status: 'success'})-[:BUILT_FROM]->(s:Service)
WHERE b.duration IS NOT NULL
WITH s.name as service, avg(b.duration) as avgDuration, count(b) as count
MATCH (pt:ProjectType)-[:USES_PIPELINE]->(pi:PipelineInstruction)
WHERE pi.projectType = service OR service IN pi.metadata
RETURN service, avgDuration, count, pi.buildCommand, pi.testCommand
ORDER BY count DESC;

// Q34: Learn from failed builds (what patterns to avoid?)
MATCH (b:Build {status: 'failed'})-[:HAS_ERROR]->(e:Error)
MATCH (b)-[:BUILT_FROM]->(s:Service)
RETURN s.name, e.type, e.message, count(*) as occurrences
ORDER BY occurrences DESC
LIMIT 20;

// Q35: Get resolution recommendations based on history
MATCH (ep:ErrorPattern)-[:RESOLVED_BY]->(r:Resolution)
WHERE r.automated = true AND r.successRate > 0.7
RETURN ep.pattern, ep.language, r.name, r.steps, r.successRate
ORDER BY r.successRate DESC;

// Q36: Identify risky services (frequent failures)
MATCH (s:Service)<-[:BUILT_FROM]-(b:Build)
WITH s, count(b) as total, 
     sum(CASE WHEN b.status = 'failed' THEN 1 ELSE 0 END) as failed
WHERE total > 5 AND (1.0 * failed / total) > 0.3
RETURN s.name, total, failed, round(100.0 * failed / total, 1) as failRate
ORDER BY failRate DESC;
