#!/bin/bash
# Neo4j Initialization Script for Docker
# This script runs automatically when Neo4j container starts

echo "Waiting for Neo4j to be ready..."
sleep 30

echo "Checking if Neo4j is responding..."
until cypher-shell -u neo4j -p callistoai123 "RETURN 1" > /dev/null 2>&1; do
  echo "Neo4j not ready yet, waiting..."
  sleep 5
done

echo "Neo4j is ready!"

echo "Checking if database is already initialized..."
SERVICE_COUNT=$(cypher-shell -u neo4j -p callistoai123 "MATCH (s:Service) RETURN count(s) as count" --format plain 2>/dev/null | tail -n 1)

if [ "$SERVICE_COUNT" = "0" ] || [ -z "$SERVICE_COUNT" ]; then
  echo "Database is empty, initializing with sample data..."
  
  # Run the initialization script
  cypher-shell -u neo4j -p callistoai123 -f /neo4j-init/init.cypher
  
  if [ $? -eq 0 ]; then
    echo "✅ Neo4j database initialized successfully!"
    echo ""
    echo "Created:"
    cypher-shell -u neo4j -p callistoai123 "
      MATCH (s:Service)
      WITH count(s) as serviceCount
      MATCH (i:Instruction)
      WITH serviceCount, count(i) as instructionCount
      MATCH (b:Build)
      WITH serviceCount, instructionCount, count(b) as buildCount
      MATCH ()-[r:DEPENDS_ON]->()
      RETURN 
        serviceCount as Services,
        instructionCount as Instructions,
        buildCount as Builds,
        count(r) as Dependencies
    " --format plain
  else
    echo "❌ Failed to initialize Neo4j database"
    exit 1
  fi
else
  echo "✅ Database already initialized with $SERVICE_COUNT services"
  echo "Skipping initialization to preserve existing data."
  echo ""
  echo "To re-initialize, run:"
  echo "  docker exec -it callisto-neo4j cypher-shell -u neo4j -p callistoai123 -f /neo4j-init/init.cypher"
fi

echo ""
echo "Neo4j initialization complete!"
