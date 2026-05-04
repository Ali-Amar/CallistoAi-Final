/**
 * Neo4j Graph Schema Documentation
 * Provides LLMs with understanding of the knowledge graph structure
 */

export const graphSchema = `# CallistoAI Neo4j Graph Schema

## Node Types

### Service
Represents a microservice in the CallistoAI system
Properties:
- id: string (unique identifier)
- name: string (service name: "api", "worker", "ui")
- type: string ("backend", "frontend", "worker")
- status: string ("healthy", "degraded", "down")
- version: string (current version)
- repository: string (git repository URL)
- lastBuildTime: datetime
- metadata: map (additional properties)

### Instruction
Build/test/deploy instructions for services
Properties:
- id: string
- type: string ("build", "test", "deploy", "rollback")
- serviceName: string
- steps: list<string> (ordered steps)
- prerequisites: list<string>
- environment: map (environment variables)
- priority: integer

### Build
Historical build records
Properties:
- buildNumber: integer
- service: string
- status: string ("success", "failure", "unstable", "aborted")
- duration: integer (milliseconds)
- branch: string
- commit: string (git commit hash)
- timestamp: datetime
- errorMessage: string (if failed)

### Dependency
External dependencies (npm packages, libraries)
Properties:
- name: string (package name)
- version: string
- type: string ("npm", "system", "api")

### Error
Build error messages for pattern analysis
Properties:
- message: string (error message)
- stackTrace: string
- category: string ("compilation", "test", "deployment")
- occurrences: integer

## Relationship Types

### DEPENDS_ON
Service → Service
Represents service-to-service dependencies

### HAS_INSTRUCTION
Service → Instruction
Links services to their build/test/deploy instructions

### HAS_BUILD
Service → Build
Links services to their build history

### HAS_ERROR
Build → Error
Links failed builds to error messages

### USES
Service → Dependency
Links services to external dependencies

## Common Query Patterns

### Get Build Instructions
\`\`\`cypher
MATCH (s:Service {name: $service})-[:HAS_INSTRUCTION]->(i:Instruction {type: $task})
RETURN i.steps, i.prerequisites, i.environment
\`\`\`

### Query Dependency Graph (Upstream)
\`\`\`cypher
MATCH path = (s:Service {name: $service})<-[:DEPENDS_ON*1..3]-(dep:Service)
RETURN dep, relationships(path)
\`\`\`

### Find Circular Dependencies
\`\`\`cypher
MATCH path = (s:Service)-[:DEPENDS_ON*]->(s)
RETURN [node in nodes(path) | node.name] as cycle
\`\`\`

### Analyze Failure Patterns (Last 7 Days)
\`\`\`cypher
MATCH (b:Build {status: 'failure'})-[:HAS_ERROR]->(e:Error)
WHERE b.timestamp > datetime() - duration({days: 7})
WITH e.message as error, count(b) as occurrences
WHERE occurrences >= 2
RETURN error, occurrences
ORDER BY occurrences DESC
\`\`\`

## Index Types

### Full-Text Search Index
Name: searchIndex
Indexes: Service.name, Instruction.steps, Error.message, Dependency.name
Usage: CALL db.index.fulltext.queryNodes('searchIndex', $query)
`;
