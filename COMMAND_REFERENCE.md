# 🚀 CallistoAI Local Development - Command Reference Card

Print this or bookmark it!

---

## ⚡ Quick Commands

```powershell
# Start everything (do this first!)
.\scripts\startup-all.ps1

# Check if everything's working
.\scripts\health-check.ps1

# Stop everything
.\scripts\stop-all.ps1

# Reset everything (fresh start)
.\scripts\reset-all.ps1
```

---

## 🌐 Access Services

| Service | URL | Purpose |
|---------|-----|---------|
| **API** | http://localhost:3000 | Main REST API |
| **MCP Gateway** | http://localhost:3001 | Model Context Protocol Gateway |
| **MCP Server** | http://localhost:3002 | MCP Backend Server |
| **Neo4j** | http://localhost:7474 | Graph Database UI |
| **Jenkins** | http://localhost:8080 | CI/CD Platform |
| **Redis CLI** | `redis-cli` | Redis Shell |
| **Kafka Topics** | Via CLI | Message Broker |

---

## 📊 Service Ports Reference

```
3000 - API Server
3001 - MCP Gateway
3002 - MCP Server
6379 - Redis
7474 - Neo4j HTTP
7687 - Neo4j Bolt
8080 - Jenkins
8200 - Vault (if running)
9092 - Kafka
2181 - Zookeeper
50000 - Jenkins Agent
```

---

## 💻 Process Management

```powershell
# View all Node processes
Get-Process node

# View specific Node process
Get-Process node | Where-Object CommandLine -Match "workers"

# Kill all Node processes
Get-Process node | Stop-Process -Force

# Kill specific process
taskkill /PID <number> /F
```

---

## 🔍 Port & Network Diagnostics

```powershell
# Check if port is in use
Test-NetConnection localhost -Port 3000

# Find what's using a port
netstat -ano | findstr :3000

# Kill process using port
taskkill /PID <number> /F
```

---

## 📝 Environment & Configuration

```powershell
# Copy environment template
Copy-Item .env.example .env

# Edit environment
notepad .env

# Verify environment is loaded
$env:NEO4J_URI
$env:KAFKA_BROKERS
$env:API_PORT
```

---

## 🔧 Dependency Management

```powershell
# Update all dependencies
npm update

# Install specific package
npm install package-name

# Clean install all
npm ci

# Remove node_modules  
Remove-Item -Recurse -Force node_modules

# Reinstall
npm install
```

---

## 📚 Documentation Reference

| Document | Command | Purpose |
|----------|---------|---------|
| Quick Start | `QUICK_START_LOCAL.md` | 5-min setup |
| Setup Guide | `LOCAL_SETUP_GUIDE.md` | Detailed setup |
| Configuration | `CONFIG_MIGRATION_GUIDE.md` | Config help |
| Scripts | `STARTUP_SERVICES.md` | Script docs |
| Troubleshooting | `TROUBLESHOOTING_DOCKER_TO_LOCAL.md` | Fix issues |
| Overview | `DOCKER_TO_LOCAL_REFACTORING.md` | Architecture |

---

## 🐛 Common Issues Quick Fixes

### "Port already in use"
```powershell
netstat -ano | findstr :3000
taskkill /PID <number> /F
.\scripts\startup-all.ps1
```

### "Cannot find module"
```powershell
cd <service-directory>
npm install
npm run dev
```

### "Cannot connect to service"
```powershell
.\scripts\health-check.ps1
# Check which services are down
# Restart infrastructure if needed
```

### "Environment not loading"
```powershell
# Verify file exists
Test-Path .env

# Verify content
Get-Content .env | head -5

# Make sure in correct directory
cd e:\CallistoAI-projects\Callisto-MVP
```

### ".env file issues"
```powershell
# Rebuild from template
Copy-Item .env.example .env
notepad .env  # Edit with your values
.\scripts\startup-all.ps1
```

---

## 🧪 Testing Services

### Redis
```powershell
redis-cli ping
# Expected: PONG
```

### Neo4j
```powershell
Invoke-WebRequest http://localhost:7474
# Expected: 200 OK + HTML content
```

### API
```powershell
Invoke-WebRequest http://localhost:3000/health
# Expected: 200 OK + JSON response
```

### Jenkins
```powershell
Invoke-WebRequest http://localhost:8080
# Expected: 200 OK + Jenkins UI
```

---

## 📊 System Monitoring

```powershell
# View Node processes and memory
Get-Process node | Select-Object ProcessName, @{Name="Memory(MB)"; Expression={$_.WorkingSet/1MB -as [int]}}

# View all processes using system resources
Get-Process | Where-Object {$_.WorkingSet -gt 100MB} | Sort-Object WorkingSet -Descending

# Real-time monitoring
Watch-Object { Get-Process node | Measure-Object WorkingSet -Sum }
```

---

## 🔑 Authentication & Tokens

### Jenkins API Token
```
1. Go to http://localhost:8080
2. Login as admin
3. Click admin name → Configure
4. Add API Token
5. Copy to .env: JENKINS_API_TOKEN=<token>
```

### OpenAI API Key
1. Get from: https://platform.openai.com/api-keys
2. Add to .env: `OPENAI_API_KEY=sk-xxx`
3. Restart applications: `Get-Process node | Stop-Process -Force`

---

## 📦 Docker Commands (Infrastructure Only)

```powershell
# View running containers
docker ps

# View all containers
docker ps -a

# View container logs
docker logs <container-name>

# Stop container
docker stop <container-name>

# Remove container
docker rm <container-name>

# View volumes
docker volume ls

# Clean up unused volumes
docker volume prune

# View networks
docker network ls
```

---

## 🔄 Database Commands

### Neo4j
```powershell
# Access Neo4j Browser
http://localhost:7474

# Clear all data
docker exec callisto-neo4j cypher-shell -u neo4j -p callistoai123 "MATCH (n) DELETE n"

# Run custom query
docker exec callisto-neo4j cypher-shell -u neo4j -p callistoai123 "MATCH (n) RETURN count(n)"
```

### Redis
```powershell
# Connect to Redis
redis-cli

# Commands inside redis-cli
> PING              # Test connection
> KEYS *            # List all keys
> GET key-name      # Get value
> DEL key-name      # Delete key
> FLUSHALL          # Clear entire cache
> SAVE              # Save to disk
> CONFIG GET *      # View config
```

---

## 🚀 First-Time Setup Checklist

- [ ] Prerequisites installed (Node, Git, Docker)
- [ ] Project cloned
- [ ] .env copied from .env.example
- [ ] Infrastructure started (Redis, Neo4j, Kafka)
- [ ] `npm install` run in each service
- [ ] `.\scripts\startup-all.ps1` executed
- [ ] `.\scripts\health-check.ps1` shows all green
- [ ] Can access http://localhost:3000
- [ ] Can access http://localhost:7474

---

## 📞 When Something Goes Wrong

1. **First**: Run `.\scripts\health-check.ps1`
2. **Then**: Check logs in terminal windows
3. **Next**: Review `TROUBLESHOOTING_DOCKER_TO_LOCAL.md`
4. **Finally**: Reset if needed `.\scripts\reset-all.ps1`

---

## 💡 Pro Tips

### Tip 1: Multiple Terminals
Keep these terminals open:
- Terminal 1: Logs from startup
- Terminal 2: For manual commands
- Terminal 3: For Git operations
- Terminal 4: For Docker commands

### Tip 2: IDE Integration
- VSCode: Open `code .`
- Files hot-reload automatically
- Logs visible in separate terminals

### Tip 3: Fast Development
1. Edit code in IDE
2. Watch auto-reload in terminal
3. Test in browser
4. No Docker rebuild needed!

### Tip 4: Save Time
```powershell
# Add to PowerShell profile ($PROFILE)
function callisto-start { .\scripts\startup-all.ps1 }
function callisto-check { .\scripts\health-check.ps1 }
function callisto-stop { .\scripts\stop-all.ps1 }
```

---

## 🎯 Daily Workflow

```powershell
# Morning
.\scripts\startup-all.ps1
.\scripts\health-check.ps1

# During development
# - Edit code
# - Watch auto-reload
# - Check logs

# Evening  
.\scripts\stop-all.ps1
```

---

## 📚 Full Documentation

| Section | File |
|---------|------|
| Start here | `QUICK_START_LOCAL.md` |
| Setup | `LOCAL_SETUP_GUIDE.md` |
| Configuration | `CONFIG_MIGRATION_GUIDE.md` |
| Scripts | `STARTUP_SERVICES.md` |
| Troubleshooting | `TROUBLESHOOTING_DOCKER_TO_LOCAL.md` |
| Overview | `DOCKER_TO_LOCAL_REFACTORING.md` |

---

**Print this card | Bookmark this | Share with team**

Last updated: April 2, 2026 ✅

