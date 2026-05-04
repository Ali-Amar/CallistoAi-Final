# Neo4j Auto-Initialization

This directory contains scripts that automatically populate the Neo4j database with sample data when the Docker container starts.

## Files

- **init.cypher** - Cypher script containing all the data initialization queries
- **init.sh** - Shell script that runs the Cypher script automatically
- **README.md** - This file

## What Gets Created

The initialization script creates:

### Services (9 total)
1. **ui** - React + Vite frontend
2. **api** - Node.js + Express backend
3. **workers** - Node.js worker service
4. **mcp-server** - Model Context Protocol server
5. **sample-service** - Example microservice
6. **database** - Neo4j infrastructure
7. **redis** - Redis cache infrastructure
8. **kafka** - Apache Kafka infrastructure
9. **jenkins** - Jenkins CI/CD infrastructure

### Dependencies (12 relationships)
- UI depends on API
- API depends on Database, Redis, Kafka
- Workers depend on Kafka, Redis, Jenkins
- MCP Server depends on Database, Kafka, Redis, Jenkins
- Sample Service depends on Database

### Build Instructions (13 instruction sets)
Each service has build, test, and/or deploy instructions with:
- Step-by-step commands
- Required tools (npm, docker, etc.)
- Environment variables
- Estimated duration

### Sample Build History (3 builds)
- API builds with SUCCESS and FAILURE examples
- UI build with SUCCESS
- Includes timestamps, commits, durations

### Environments (3)
- Development (localhost:3000)
- Staging (staging.callisto.ai)
- Production (callisto.ai)

## How It Works

1. **Docker starts Neo4j container**
2. **init.sh waits 30 seconds** for Neo4j to be fully ready
3. **Checks if database is empty** by counting Service nodes
4. **If empty**: Runs init.cypher to populate data
5. **If not empty**: Skips initialization to preserve existing data

## Manual Re-initialization

If you need to manually reinitialize the database:

### Option 1: From inside the container
```bash
docker exec -it callisto-neo4j /neo4j-init/init.sh
```

### Option 2: Run Cypher directly
```bash
docker exec -it callisto-neo4j cypher-shell -u neo4j -p callistoai123 -f /neo4j-init/init.cypher
```

### Option 3: From API (after system is running)
```bash
cd ../api
npm run init-neo4j
```

## Verifying Data

Check if data was created:

```bash
# Count services
docker exec -it callisto-neo4j cypher-shell -u neo4j -p callistoai123 "MATCH (s:Service) RETURN count(s)"

# List all services
docker exec -it callisto-neo4j cypher-shell -u neo4j -p callistoai123 "MATCH (s:Service) RETURN s.id, s.name, s.type"

# View dependency graph
docker exec -it callisto-neo4j cypher-shell -u neo4j -p callistoai123 "MATCH (s:Service)-[r:DEPENDS_ON]->(d:Service) RETURN s.name, d.name"
```

## Testing the API

After initialization, test the API endpoints:

```powershell
# Get all services
curl http://localhost:3000/api/dependencies/services

# Get specific service details
curl http://localhost:3000/api/dependencies/services/api

# Get build instructions
curl http://localhost:3000/api/dependencies/services/api/instructions/build

# Check for circular dependencies
curl http://localhost:3000/api/dependencies/circular
```

## Troubleshooting

### Database not initializing?

Check the logs:
```bash
docker logs callisto-neo4j
```

Look for messages like:
- "Waiting for Neo4j to be ready..."
- "Database is empty, initializing with sample data..."
- "✅ Neo4j database initialized successfully!"

### Force re-initialization

If you want to clear and reinitialize:

```bash
# Stop and remove Neo4j container and volume
docker-compose down
docker volume rm workers_neo4j-data

# Start fresh
docker-compose up -d neo4j

# Wait 60 seconds, then check
docker logs callisto-neo4j
```

### Manual initialization if auto-init fails

```bash
# Wait for Neo4j to be ready
sleep 45

# Run initialization manually
docker exec -it callisto-neo4j cypher-shell -u neo4j -p callistoai123 -f /neo4j-init/init.cypher
```

## Customizing the Data

To add more services or modify the sample data:

1. Edit `init.cypher` with your changes
2. Restart the Neo4j container:
   ```bash
   docker-compose restart neo4j
   ```
3. Or run the script manually to reload data

## Notes

- The script automatically detects if data already exists
- It won't overwrite existing data unless you clear it first
- The script creates realistic sample data for testing
- All timestamps use Neo4j's `datetime()` function for accurate dates
