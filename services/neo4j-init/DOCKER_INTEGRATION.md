# Docker Compose Integration - Neo4j Graph Initialization

## Overview

This guide shows how to integrate Neo4j graph initialization into your Docker Compose setup so the graph is automatically initialized when containers start.

---

## Updated docker-compose.yml Configuration

Add or update the Neo4j service in your `docker-compose.yml`:

```yaml
version: '3.8'

services:
  # ... existing services ...

  neo4j:
    image: neo4j:5.15-community
    container_name: callisto-neo4j
    environment:
      NEO4J_AUTH: none  # Development: no auth. Production: use strong password
      # Or with authentication:
      # NEO4J_AUTH: neo4j/your-strong-password-here
      
      # Additional Neo4j settings
      NEO4J_dbms_memory_heap_initial__size: 512m
      NEO4J_dbms_memory_heap_max__size: 1g
      NEO4J_dbms_memory_pagecache_size: 512m
    
    volumes:
      # Data persistence
      - neo4j_data:/data
      
      # Import initialization scripts
      - ./neo4j-init/cypher-init.cypher:/var/lib/neo4j/import/init.cypher
      - ./neo4j-init/graph-data.json:/var/lib/neo4j/import/graph-data.json
      
      # Logs (optional)
      - neo4j_logs:/logs
    
    ports:
      - "7474:7474"  # Browser
      - "7687:7687"  # Bolt protocol
    
    networks:
      - callisto-network
    
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:7474"]
      interval: 5s
      timeout: 3s
      retries: 5
      start_period: 10s
    
    depends_on:
      - redis
      - kafka
    
    # Optional: Run initialization script on startup
    # This requires a separate init service (see below)

  # Optional: Neo4j Initialization Service
  # This service runs after Neo4j is healthy and initializes the graph
  neo4j-init:
    build:
      context: ./docker-vault-init
      dockerfile: Dockerfile.neo4j-init
    container_name: callisto-neo4j-init
    depends_on:
      neo4j:
        condition: service_healthy
    environment:
      NEO4J_URI: http://neo4j:7474
      NEO4J_BOLT: bolt://neo4j:7687
      NEO4J_USERNAME: neo4j
      NEO4J_PASSWORD: neo4j
    volumes:
      - ./neo4j-init:/app/neo4j-init
    networks:
      - callisto-network
    # Only run once on startup
    restart: "no"

  # ... rest of your services ...

volumes:
  neo4j_data:
    driver: local
  neo4j_logs:
    driver: local
  # ... other volumes ...

networks:
  callisto-network:
    driver: bridge
```

---

## Option 1: Simple Initialization (No Docker Build)

If you just want automatic initialization without a separate service, use this simpler approach:

```yaml
neo4j:
  image: neo4j:5.15-community
  container_name: callisto-neo4j
  environment:
    NEO4J_AUTH: none
  volumes:
    - neo4j_data:/data
    - ./neo4j-init/cypher-init.cypher:/var/lib/neo4j/import/init.cypher
    - ./docker-vault-init/neo4j-init.sh:/docker-entrypoint-initdb.d/neo4j-init.sh
  ports:
    - "7474:7474"
    - "7687:7687"
  networks:
    - callisto-network
```

Then create `docker-vault-init/Dockerfile.neo4j-init`:

```dockerfile
FROM neo4j:5.15-community

# Copy initialization script
COPY neo4j-init.sh /docker-entrypoint-initdb.d/
RUN chmod +x /docker-entrypoint-initdb.d/neo4j-init.sh

# The script will run automatically when Neo4j starts
```

---

## Option 2: Manual Initialization (Most Control)

Create a dedicated initialization service that runs after Neo4j is healthy:

```yaml
neo4j-init:
  image: node:18-alpine
  container_name: callisto-neo4j-init
  working_dir: /app
  volumes:
    - ./neo4j-init:/app
  environment:
    NEO4J_URI: http://neo4j:7474
    NEO4J_BOLT: bolt://neo4j:7687
    NEO4J_USERNAME: neo4j
    NEO4J_PASSWORD: neo4j
  depends_on:
    neo4j:
      condition: service_healthy
  networks:
    - callisto-network
  command: >
    sh -c "
    npm install redis &&
    node -e \"
    require('fs').writeFileSync('/tmp/init.log', 'Initializing Neo4j...\\n');
    // Import cypher-init.cypher via HTTP API
    const http = require('http');
    const cypher = require('fs').readFileSync('/app/cypher-init.cypher', 'utf8');
    const body = JSON.stringify({
      statements: cypher.split(';').map(s => ({ statement: s.trim() }))
    });
    const options = {
      hostname: 'neo4j',
      port: 7474,
      path: '/db/neo4j/tx/commit',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Basic ' + Buffer.from('neo4j:neo4j').toString('base64')
      }
    };
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log('Neo4j initialization complete!');
        process.exit(res.statusCode === 200 ? 0 : 1);
      });
    });
    req.on('error', (e) => {
      console.error('Error:', e);
      process.exit(1);
    });
    req.write(body);
    req.end();
    \"
    "
  restart: "no"
```

---

## Option 3: Bash Script Initialization (Docker)

Create `docker-vault-init/Dockerfile.neo4j-init`:

```dockerfile
FROM curlimages/curl:latest

RUN apk add --no-cache bash

COPY neo4j-init.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/neo4j-init.sh

ENTRYPOINT ["/usr/local/bin/neo4j-init.sh"]
```

Then use in docker-compose.yml:

```yaml
neo4j-init:
  build:
    context: ./docker-vault-init
    dockerfile: Dockerfile.neo4j-init
  container_name: callisto-neo4j-init
  depends_on:
    neo4j:
      condition: service_healthy
  environment:
    NEO4J_URI: "http://neo4j:7474"
    NEO4J_USERNAME: "neo4j"
    NEO4J_PASSWORD: "neo4j"
  volumes:
    - ./neo4j-init:/app/neo4j-init
  networks:
    - callisto-network
  restart: "no"
```

---

## Complete Example: Full Stack with Neo4j

Here's a complete `docker-compose.yml` with all services including Neo4j:

```yaml
version: '3.8'

services:
  # Neo4j Graph Database
  neo4j:
    image: neo4j:5.15-community
    container_name: callisto-neo4j
    environment:
      NEO4J_AUTH: neo4j/development
      NEO4J_dbms_memory_heap_initial__size: 512m
      NEO4J_dbms_memory_heap_max__size: 1g
    volumes:
      - neo4j_data:/data
      - ./neo4j-init/cypher-init.cypher:/var/lib/neo4j/import/init.cypher
    ports:
      - "7474:7474"
      - "7687:7687"
    networks:
      - callisto-network
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:7474"]
      interval: 10s
      timeout: 5s
      retries: 5

  # Redis Cache (also stores graph data)
  redis:
    image: redis:7-alpine
    container_name: callisto-redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    networks:
      - callisto-network
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  # Kafka Message Queue
  kafka:
    image: confluentinc/cp-kafka:7.4.0
    container_name: callisto-kafka
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://kafka:9092
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1
    depends_on:
      - zookeeper
    networks:
      - callisto-network
    healthcheck:
      test: ["CMD", "kafka-broker-api-versions", "--bootstrap-servers", "localhost:9092"]
      interval: 10s
      timeout: 5s
      retries: 5

  zookeeper:
    image: confluentinc/cp-zookeeper:7.4.0
    container_name: callisto-zookeeper
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181
    networks:
      - callisto-network

  # API Server
  api:
    build:
      context: ./api
      dockerfile: Dockerfile
    container_name: callisto-api
    environment:
      NODE_ENV: development
      REDIS_URL: redis://redis:6379
      NEO4J_URI: bolt://neo4j:7687
      KAFKA_BROKER: kafka:9092
    ports:
      - "3000:3000"
    depends_on:
      neo4j:
        condition: service_healthy
      redis:
        condition: service_healthy
      kafka:
        condition: service_healthy
    networks:
      - callisto-network
    volumes:
      - ./api:/app

  # UI Server
  ui:
    build:
      context: ./ui
      dockerfile: Dockerfile
    container_name: callisto-ui
    ports:
      - "3001:3000"
    depends_on:
      - api
    networks:
      - callisto-network

  # Workers
  workers:
    build:
      context: ./workers
      dockerfile: Dockerfile
    container_name: callisto-workers
    environment:
      REDIS_URL: redis://redis:6379
      KAFKA_BROKER: kafka:9092
      NEO4J_URI: bolt://neo4j:7687
    depends_on:
      neo4j:
        condition: service_healthy
      redis:
        condition: service_healthy
      kafka:
        condition: service_healthy
    networks:
      - callisto-network

  # MCP Server
  mcp-server:
    build:
      context: ./mcp-server
      dockerfile: Dockerfile
    container_name: callisto-mcp-server
    ports:
      - "3002:3002"
    environment:
      REDIS_URL: redis://redis:6379
      NEO4J_URI: bolt://neo4j:7687
    depends_on:
      - api
      - redis
    networks:
      - callisto-network

volumes:
  neo4j_data:
  redis_data:

networks:
  callisto-network:
    driver: bridge
```

---

## Startup Commands

### Start with Graph Initialization

```bash
# Start all services
docker-compose up -d

# Wait for Neo4j to be healthy (check logs)
docker-compose logs neo4j | grep "Started"

# Run initialization manually if needed
docker exec callisto-neo4j cypher-shell < ./neo4j-init/cypher-init.cypher
```

### Or use the PowerShell script

```powershell
# Windows
cd neo4j-init
.\Import-GraphData.ps1 -Neo4jUri "http://localhost:7474" -ExportRedis
```

### Or use the Node.js export script

```bash
# Export Redis graph to Neo4j
cd neo4j-init
node export-redis-to-neo4j.js
```

---

## Health Checks

### Verify Neo4j is running

```bash
# Check Neo4j Browser
curl http://localhost:7474

# Check Bolt protocol
docker exec callisto-neo4j cypher-shell -u neo4j -p neo4j "RETURN 'Connected'"
```

### Check graph is initialized

```bash
# Count nodes
docker exec callisto-neo4j cypher-shell -u neo4j -p neo4j "MATCH (n) RETURN count(n)"

# List node types
docker exec callisto-neo4j cypher-shell -u neo4j -p neo4j "MATCH (n) RETURN labels(n)[0] as type, count(*) as count"
```

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `NEO4J_AUTH` | `none` | Authentication (format: username/password or none) |
| `NEO4J_dbms_memory_heap_initial__size` | `512m` | Initial heap size |
| `NEO4J_dbms_memory_heap_max__size` | `1g` | Maximum heap size |
| `NEO4J_dbms_memory_pagecache_size` | `512m` | Page cache size |

---

## Troubleshooting

### Neo4j won't start

```bash
# Check logs
docker-compose logs neo4j

# Restart
docker-compose down neo4j
docker volume rm callisto_neo4j_data
docker-compose up -d neo4j
```

### Initialization fails

```bash
# Check if Neo4j is healthy
docker-compose ps neo4j

# Run initialization manually
docker exec callisto-neo4j cypher-shell < ./neo4j-init/cypher-init.cypher
```

### Memory issues

Adjust in docker-compose.yml:

```yaml
environment:
  NEO4J_dbms_memory_heap_max__size: 2g
  NEO4J_dbms_memory_pagecache_size: 1g
```

---

## Next Steps

1. ✅ Add the Neo4j service to your docker-compose.yml
2. ✅ Copy Neo4j initialization files to project
3. ✅ Run `docker-compose up -d neo4j`
4. ✅ Verify at http://localhost:7474
5. ✅ Import graph data using one of the methods above
6. ✅ Query the graph via Neo4j Browser or HTTP API

---

## References

- **Neo4j Docker Image**: https://hub.docker.com/_/neo4j
- **Neo4j Documentation**: https://neo4j.com/docs/
- **Cypher Query Language**: https://neo4j.com/docs/cypher-manual/
- **Docker Compose Docs**: https://docs.docker.com/compose/
