# CallistoAI Local Development - Quick Start Guide

## 🎯 Goal
Run CallistoAI entirely locally **without Docker** for faster development.

## ⚡ 5-Minute Quick Start

### 1. One-Command Setup
```powershell
# From project root
cd e:\CallistoAI-projects\Callisto-MVP
.\scripts\startup-all.ps1
```

That's it! This script will:
- ✅ Check prerequisites
- ✅ Start all infrastructure (Neo4j, Redis, etc.)
- ✅ Install dependencies
- ✅ Start all applications in separate terminals

### 2. Verify It's Working
```powershell
.\scripts\health-check.ps1
```

You should see:
```
✓ Redis
✓ Neo4j (Bolt)  
✓ Neo4j (HTTP)
✓ Jenkins
✓ API
✓ MCP Gateway
✓ MCP Server
[Summary] 8/8 services healthy
```

### 3. Access Your Services
| Service | URL | Purpose |
|---------|-----|---------|
| **API** | http://localhost:3000 | Main REST API |
| **MCP Gateway** | http://localhost:3001 | Model Context Protocol |
| **MCP Server** | http://localhost:3002 | MCP Backend |
| **Neo4j** | http://localhost:7474 | Graph Database UI |
| **Jenkins** | http://localhost:8080 | CI/CD Platform |
| **Redis** | localhost:6379 | Cache (redis-cli) |

---

## 📋 Prerequisites

You need these installed first:

### ✅ Check Installation
```powershell
node --version      # Should be v18+
npm --version       # Should be v9+
git --version       # Any version
docker --version    # Optional but recommended
```

### ❌ Missing Something?

**Node.js:**
- Download: https://nodejs.org/ (LTS)
- Install and restart PowerShell
- Verify: `node --version`

**Git:**
- Download: https://git-scm.com/
- Install and restart PowerShell

**Docker (optional but recommended):**
- Download: https://www.docker.com/products/docker-desktop

**Kafka on Windows (complex locally):**
- We provide `docker-compose.kafka.yml` for this
- Runs only Kafka/Zookeeper in Docker (lightweight)

---

## 🚀 Detailed Setup

### Step 1: Copy Environment File
```powershell
# Navigate to project root
cd e:\CallistoAI-projects\Callisto-MVP

# Copy environment template
Copy-Item .env.example .env

# (Optional) Edit if changing default ports/credentials
notepad .env
```

### Step 2: Install Services

**Option A: Docker-based (Recommended - Easier)**
```powershell
# Start infrastructure in Docker
docker run -d -p 6379:6379 --name redis redis:7-alpine
docker run -d -p 7474:7474 -p 7687:7687 -e NEO4J_AUTH=neo4j/callistoai123 --name neo4j neo4j:5.15-community
docker run -d -p 8080:8080 -p 50000:50000 -v jenkins-data:/var/jenkins_home --name jenkins jenkins/jenkins:lts-jdk17
docker-compose -f docker-compose.kafka.yml up -d
```

**Option B: Native Installation (Advanced)**
- See [LOCAL_SETUP_GUIDE.md](docs/LOCAL_SETUP_GUIDE.md) for detailed instructions
- Requires: Redis (Memurai or WSL), Java, additional setup time

### Step 3: Start Applications
```powershell
.\scripts\startup-all.ps1
```

New PowerShell windows will open for each service:
- Terminal 1: Workers
- Terminal 2: MCP Server  
- Terminal 3: MCP Gateway
- Terminal 4: API

Watch logs in each terminal for confirmation.

### Step 4: First-Time Configuration

**Get Jenkins API Token:**
1. Go to http://localhost:8080
2. Login: `admin` / (check logs for password)
3. Profile → Configure → Add API Token
4. Copy token to `.env`:
   ```env
   JENKINS_API_TOKEN=your-token-here
   ```

**Restart applications after .env changes:**
```powershell
# Stop all
Get-Process node | Stop-Process -Force

# Start again
.\scripts\startup-all.ps1
```

---

## 🎮 Common Commands

### ✅ Health Check
```powershell
.\scripts\health-check.ps1
```

### 🛑 Stop All Services
```powershell
.\scripts\stop-all.ps1
```

### 🔄 Full Reset
```powershell
.\scripts\reset-all.ps1
# Type: reset-everything
```

### 🔍 View Logs
```powershell
# Logs appear in each service's terminal window
# Or follow in main terminal:
Get-Process node | Format-Table ProcessName, @{Name="Memory(MB)"; Expression={$_.WorkingSet/1MB -as [int]}}
```

### 📊 Check Service Status
```powershell
# All
Get-Process node

# Specific
Get-Process node | Where-Object CommandLine -Match "workers"
```

---

## 🐛 Quick Troubleshooting

### Issue: "Cannot find module" error
```powershell
cd workers
npm install
cd ..
```

### Issue: "Port already in use" error
```powershell
# Find what's using port
netstat -ano | findstr :3000

# Kill it
taskkill /PID <number> /F
```

### Issue: "Cannot connect to Redis"
```powershell
# Test
redis-cli ping
# Should return: PONG

# If not running - start
docker run -d -p 6379:6379 --name redis redis:7-alpine
```

### Issue: .env not loading
```powershell
# Verify file exists in correct location
cd e:\CallistoAI-projects\Callisto-MVP
Test-Path .env
# Should print: True
```

### Issue: Neo4j connection error
```powershell
# Access browser
curl http://localhost:7474
# Or open http://localhost:7474 in browser
```

**More troubleshooting:** See [TROUBLESHOOTING_DOCKER_TO_LOCAL.md](docs/TROUBLESHOOTING_DOCKER_TO_LOCAL.md)

---

## 📚 Detailed Guides

| Guide | Purpose |
|-------|---------|
| [LOCAL_SETUP_GUIDE.md](docs/LOCAL_SETUP_GUIDE.md) | Full infrastructure setup options |
| [CONFIG_MIGRATION_GUIDE.md](docs/CONFIG_MIGRATION_GUIDE.md) | Docker → Local configuration changes |
| [STARTUP_SERVICES.md](docs/STARTUP_SERVICES.md) | Advanced startup script documentation |
| [TROUBLESHOOTING_DOCKER_TO_LOCAL.md](docs/TROUBLESHOOTING_DOCKER_TO_LOCAL.md) | Comprehensive troubleshooting |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────┐
│         CallistoAI Local Development                │
├─────────────────────────────────────────────────────┤
│                                                     │
│  ┌──────────────────────────────────────────────┐  │
│  │     Application Layer (Node processes)       │  │
│  ├────────────┬──────────────┬─────────┬────────┤  │
│  │   API      │ MCP Gateway  │ Workers │ MCP    │  │
│  │ :3000      │    :3001     │ :3001   │ :3002  │  │
│  └────────────┴──────────────┴─────────┴────────┘  │
│         ↓           ↓            ↓          ↓       │
│  ┌──────────────────────────────────────────────┐  │
│  │      Infrastructure Layer                    │  │
│  ├───────────┬──────────┬────────┬─────────┐    │  │
│  │   Neo4j   │  Redis   │ Kafka  │Jenkins  │    │  │
│  │  :7687    │  :6379   │ :9092  │ :8080   │    │  │
│  └───────────┴──────────┴────────┴─────────┘    │  │
│                                                     │
└─────────────────────────────────────────────────────┘
```

---

## 🔑 Key Differences: Docker vs Local

| Aspect | Docker | Local |
|--------|--------|-------|
| **Setup Time** | 5-10 min | 10-15 min (first time) |
| **Resource Usage** | ~2GB | ~1.5GB |
| **Startup Time** | 30-60 sec | 10-20 sec |
| **Development** | Fast iteration | Fastest iteration |
| **Debugging** | Harder | Easy (direct logs) |
| **Port Conflicts** | Rare | More common |
| **Code Changes** | Hot reload (sometimes) | Hot reload (works better) |

---

## 🚦 Development Workflow

### Daily Startup
```powershell
# First time today
.\scripts\startup-all.ps1

# Or if already running
cd apps/api
npm run dev
```

### Making Changes
1. Edit code in your IDE
2. Server hot-reloads automatically
3. Check terminal for changes
4. No Docker rebuild needed!

### Checking Logs
```powershell
# Logs appear in each service's terminal window in real-time
# Each line timestamped and colored

# Example output:
# 2024-04-02 10:30:45 [API] ✓ Connected to Neo4j
# 2024-04-02 10:30:46 [MCP Server] listening on port 3002
```

### Running Tests
```powershell
cd workers
npm test

cd ../apps/api
npm test
```

---

## 💾 Data Management

### Back Up Data
```powershell
# Backup Neo4j
docker exec callisto-neo4j neo4j-admin database dump neo4j --to-path /tmp

# Backup Redis (if using persistence)
redis-cli BGSAVE
```

### Reset Everything
```powershell
# Clean slate
.\scripts\reset-all.ps1

# Restart fresh
.\scripts\startup-all.ps1
```

### Database Console
```powershell
# Neo4j
# http://localhost:7474
# Username: neo4j
# Password: callistoai123

# Redis CLI
redis-cli
> KEYS *
> GET key-name
```

---

## 🌐 Next Steps

### 1. Run Your First Workflow
- See [DEPLOYMENT_QUICK_REFERENCE.md](docs/DEPLOYMENT_QUICK_REFERENCE.md)
- API: `POST http://localhost:3000/api/workflow/execute-sync`

### 2. Set Up IDE Debugging
```json
// VSCode launch.json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "attach",
      "name": "Attach to Workers",
      "port": 9229,
      "skipFiles": ["<node_internals>/**"]
    }
  ]
}
```

### 3. Enable Advanced Features
- Uncomment in `.env`:
  ```env
  OPENAI_API_KEY=sk-xxx
  TAVILY_API_KEY=tvly-xxx
  ```

### 4. Explore MCP
- See [MCP_QUICK_REFERENCE.md](docs/MCP_QUICK_REFERENCE.md)
- Tools available on port 3002

---

## 📞 Support

### Quick Help
```powershell
# Check everything
.\scripts\health-check.ps1

# See full logs
Get-Content logs.txt

# Reset if stuck
.\scripts\reset-all.ps1
```

### Detailed Help
- 📖 See documentation links above
- 🐛 Check [TROUBLESHOOTING_DOCKER_TO_LOCAL.md](docs/TROUBLESHOOTING_DOCKER_TO_LOCAL.md)
- 🤝 GitHub Issues: https://github.com/Ibrahim77890/CallistoAI/issues

---

## 🎉 Ready to Go!

```powershell
# You're now ready!
.\scripts\startup-all.ps1

# Then
.\scripts\health-check.ps1

# Access services
start http://localhost:3000      # API
start http://localhost:7474      # Neo4j
start http://localhost:8080      # Jenkins
```

Happy developing! 🚀

