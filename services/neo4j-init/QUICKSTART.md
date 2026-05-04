# Neo4j Graph Data - Complete Setup Package

## 📦 What You Have

A complete, production-ready Neo4j graph initialization package for CallistoAI. Everything needed to:

- ✅ Initialize Neo4j with complete schema and sample data
- ✅ Export existing Redis graph data to Neo4j
- ✅ Auto-initialize on Docker startup
- ✅ Back up and restore graph data
- ✅ Query and maintain the graph

---

## 📁 Files in neo4j-init/ Directory

| File | Purpose | Size | How to Use |
|------|---------|------|-----------|
| **cypher-init.cypher** | Complete Cypher initialization script | ~15 KB | Copy-paste into Neo4j Browser or execute via cypher-shell |
| **export-redis-to-neo4j.js** | Node.js script to export Redis graph | ~8 KB | `node export-redis-to-neo4j.js` |
| **graph-data.json** | Complete graph structure in JSON | ~25 KB | Reference, backup, or database-agnostic format |
| **Import-GraphData.ps1** | PowerShell script for Windows users | ~12 KB | `.\Import-GraphData.ps1` (Windows) |
| **README.md** | Comprehensive guide and documentation | ~20 KB | Read for detailed instructions |
| **DOCKER_INTEGRATION.md** | Docker Compose integration guide | ~18 KB | Read for docker-compose.yml setup |

---

## 🚀 Quick Start (5 Minutes)

### Option A: Windows Users
```powershell
cd E:\CallistoAI-projects\Callisto-MVP\neo4j-init
.\Import-GraphData.ps1
```

### Option B: Linux/Mac Users
```bash
cd neo4j-init
cypher-shell -a bolt://localhost:7687 -u neo4j -p neo4j < cypher-init.cypher
```

### Option C: Web Browser (Neo4j Browser)
1. Open http://localhost:7474
2. Copy entire contents of `cypher-init.cypher`
3. Paste into Neo4j Browser query editor
4. Click "Play" button to execute

### Option D: Docker
```bash
docker-compose up -d neo4j
sleep 30
docker exec callisto-neo4j cypher-shell < neo4j-init/cypher-init.cypher
```

---

## 📊 What Gets Created

### Node Types (37 Total)
- **Services**: 10 nodes (5 core apps + 5 infrastructure services)
- **Builds**: 4 sample builds (success & failure examples)
- **Environments**: 3 nodes (development, staging, production)

### Relationships (15 Total)
- **BUILT_FROM**: Service to Build (4)
- **DEPLOYED_TO**: Build to Environment (3)
- **DEPENDS_ON**: Service dependencies (11)
- **HAS_PLAN**: Service to Build Plan (3)
- **PRODUCES**: Build to Artifact (2)
- **USES**: Build to Deployment (2)

### Indexes
- Service name (unique)
- Build taskId (unique)
- Environment name (unique)
- Build status (indexed)
- Build timestamp (indexed)

---

## 🔄 Data Flow

```
Current State (Redis):
┌─────────────────┐
│  Redis Cache    │
│ (graph:node:*) │
│ (graph:edge:*) │
└────────┬────────┘
         │
         ▼
    Export using:
 export-redis-to-neo4j.js
         │
         ▼
┌─────────────────┐
│  Neo4j Database │
│   (Cypher)      │
│ (Nodes, Rels)  │
└─────────────────┘

                  ↑
         OR use ready-made:
       cypher-init.cypher
```

---

## 📝 Sample Queries

After initialization, try these in Neo4j Browser:

### Get All Services
```cypher
MATCH (s:Service) RETURN s.name, s.type, s.status
```

### Get Build History
```cypher
MATCH (b:Build)-[:BUILT_FROM]->(s:Service)
RETURN s.name, b.buildNumber, b.status, b.duration
ORDER BY b.buildNumber DESC
```

### Get Service Dependencies
```cypher
MATCH (s:Service)-[:DEPENDS_ON*]->(dep:Service)
RETURN s.name, collect(DISTINCT dep.name) as dependencies
```

### Get Failing Builds
```cypher
MATCH (b:Build {status: 'FAILURE'})
RETURN b.serviceName, b.taskId, b.errorMessage
```

### Full Deployment Path
```cypher
MATCH (b:Build)-[:BUILT_FROM]->(s:Service)
MATCH (b)-[:DEPLOYED_TO]->(e:Environment)
RETURN s.name, b.buildNumber, b.status, e.name
```

---

## 🔧 Advanced Usage

### Export Current Redis Graph to Neo4j

```bash
cd neo4j-init

# Requires npm + redis package
npm install redis

# Export
node export-redis-to-neo4j.js

# This creates: neo4j-import-data.cypher
# Execute it in Neo4j Browser or via cypher-shell
```

### Docker Auto-Initialization

Add to your `docker-compose.yml`:

```yaml
neo4j:
  image: neo4j:5.15-community
  volumes:
    - ./neo4j-init/cypher-init.cypher:/var/lib/neo4j/import/init.cypher
    - ./docker-vault-init/neo4j-init.sh:/docker-entrypoint-initdb.d/init.sh
  environment:
    NEO4J_AUTH: neo4j/password
```

See `DOCKER_INTEGRATION.md` for complete details.

### Backup Graph

```bash
# Export to file
docker exec callisto-neo4j neo4j-admin database dump neo4j backup.dump
docker cp callisto-neo4j:/var/lib/neo4j/backup.dump ./neo4j-init/

# Restore from file
docker cp ./neo4j-init/backup.dump callisto-neo4j:/var/lib/neo4j/
docker exec callisto-neo4j neo4j-admin database load neo4j backup.dump --overwrite
```

### Clear and Reinitialize

```bash
# WARNING: Deletes all data!
docker exec callisto-neo4j cypher-shell "MATCH (n) DETACH DELETE n"

# Then reimport
docker exec callisto-neo4j cypher-shell < neo4j-init/cypher-init.cypher
```

---

## ✅ Verification Checklist

After running initialization:

- [ ] Neo4j Browser accessible at http://localhost:7474
- [ ] Bolt connection works: bolt://localhost:7687
- [ ] Query returns node count: `MATCH (n) RETURN count(n)`
  - Expected: 37+ nodes
- [ ] Services created: `MATCH (s:Service) RETURN count(s)`
  - Expected: 10 services
- [ ] Builds created: `MATCH (b:Build) RETURN count(b)`
  - Expected: 4 builds
- [ ] Relationships created: `MATCH ()-[r]->() RETURN count(r)`
  - Expected: 15+ relationships

---

## 🐳 Docker Commands

### Quick Check Neo4j Status
```bash
# Is it running?
docker ps | grep neo4j

# Check logs
docker logs callisto-neo4j

# Check health
curl http://localhost:7474

# Execute cypher
docker exec callisto-neo4j cypher-shell "MATCH (n) RETURN count(n)"
```

### Troubleshooting

```bash
# Restart Neo4j
docker-compose restart neo4j

# Remove data and restart fresh
docker volume rm callisto_neo4j_data
docker-compose up -d neo4j

# Check Neo4j memory usage
docker stats callisto-neo4j
```

---

## 📋 File Locations

```
E:\CallistoAI-projects\Callisto-MVP\
├── neo4j-init/                      # ← YOU ARE HERE
│   ├── cypher-init.cypher           # Main Cypher script
│   ├── export-redis-to-neo4j.js    # Export tool
│   ├── graph-data.json              # JSON backup
│   ├── Import-GraphData.ps1         # PowerShell script
│   ├── README.md                    # Full documentation
│   ├── DOCKER_INTEGRATION.md        # Docker setup guide
│   └── QUICKSTART.md                # This file
│
├── docker-vault-init/
│   └── neo4j-init.sh               # Bash init script
│
├── docker-compose.yml              # Add neo4j service here
└── workers/
    └── docker-compose.yml          # May also need updating
```

---

## 🎯 Use Cases

### 1. Fresh Installation
```bash
docker-compose up -d neo4j
sleep 30
.\Import-GraphData.ps1
```

### 2. Development/Testing
Use `cypher-init.cypher` - includes sample data for testing queries

### 3. Production
1. Use `DOCKER_INTEGRATION.md` to set up proper docker-compose
2. Set `NEO4J_AUTH` with strong password
3. Configure memory settings
4. Use `cypher-init.cypher` to initialize schema

### 4. Sync with Redis
```bash
node export-redis-to-neo4j.js  # Export Redis data
# Then import in Neo4j Browser
```

### 5. Data Migration
Use `graph-data.json` to migrate between databases or environments

---

## 📞 Support

### Common Issues

**Neo4j won't start:**
- Check Docker: `docker ps`
- Check ports: Port 7474 and 7687 should be free
- Check logs: `docker logs callisto-neo4j`

**Import fails:**
- Verify Neo4j is healthy: `curl http://localhost:7474`
- Try clearing data first (see Docker Commands section)
- Check file paths in PowerShell script

**Graph is empty:**
- Verify import completed: `docker exec callisto-neo4j cypher-shell "MATCH (n) RETURN count(n)"`
- Check for errors in initialization logs

**Export from Redis fails:**
- Verify Redis is running: `docker exec callisto-redis redis-cli PING`
- Install redis npm: `npm install redis`
- Check Redis data: `docker exec callisto-redis redis-cli KEYS "graph:*"`

---

## 📚 Documentation

| Document | Covers |
|----------|--------|
| **README.md** | Complete guide, queries, maintenance |
| **DOCKER_INTEGRATION.md** | Docker Compose setup, full examples |
| **QUICKSTART.md** | This file - quick reference |
| **cypher-init.cypher** | Inline comments on schema |
| **graph-data.json** | JSON structure documentation |

---

## 🎓 Next Steps

1. **Choose your method:** Windows PowerShell, Docker, or Neo4j Browser
2. **Run initialization:** One of the commands in "Quick Start" section
3. **Verify:** Check the verification checklist
4. **Explore:** Open Neo4j Browser and run sample queries
5. **Integrate:** Update your docker-compose.yml if desired
6. **Maintain:** Use backup/restore commands as needed

---

## ⚡ Performance Tips

- **For large graphs:** Increase Neo4j heap memory
  ```yaml
  NEO4J_dbms_memory_heap_max__size: 2g
  ```

- **For complex queries:** Use EXPLAIN to analyze
  ```cypher
  EXPLAIN MATCH (s:Service)-[:DEPENDS_ON*3]->(d) RETURN s, d
  ```

- **For large imports:** Batch operations
  ```cypher
  :auto LOAD CSV FROM 'file:///data.csv' AS row CREATE (n:Node {id: row.id})
  ```

---

## 🔐 Security Notes

**Development (Default)**
```yaml
NEO4J_AUTH: none
```

**Production**
```yaml
NEO4J_AUTH: neo4j/YOUR_STRONG_PASSWORD_HERE
```

Then in `Import-GraphData.ps1`:
```powershell
.\Import-GraphData.ps1 -Username "neo4j" -Password "YOUR_STRONG_PASSWORD"
```

---

## 📊 Statistics

| Item | Count |
|------|-------|
| Node Types | 6 |
| Total Nodes | 37 |
| Relationship Types | 6 |
| Total Relationships | 15+ |
| Services | 10 |
| Builds | 4 |
| Environments | 3 |
| Cypher Statements | 200+ |
| File Size (Total) | ~98 KB |

---

## 🚀 You're Ready!

Everything is set up. Choose your preferred method from **Quick Start** and initialize your graph.

**Recommended:** Start with PowerShell script if you're on Windows, or Neo4j Browser copy-paste if you prefer simplicity.

Questions? Check README.md or DOCKER_INTEGRATION.md for detailed information.

**Happy graphing! 🎉**
