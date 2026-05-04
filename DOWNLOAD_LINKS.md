# 📥 Direct Download Links - All Tools

Copy and paste to download everything you need.

---

## 🔴 REDIS (Cache) - MOST IMPORTANT FOR LOCAL

### Option 1: Memurai (Recommended - Windows Native)
📥 **Download:** https://www.memurai.com/  
✅ **Best for:** Windows users  
⏱️ **Setup time:** 5 minutes  
📝 **Instructions:** Copy link to browser → Click Download → Install

### Option 2: Windows Subsystem for Linux (WSL)
📥 **Download:** Built-in (Windows 10/11)  
✅ **Best for:** Linux preference  
⏱️ **Setup time:** 10 minutes  
```powershell
wsl --install
# Then: apt-get install redis-server
```

### Option 3: Docker Container
```powershell
docker run -d -p 6379:6379 redis:7-alpine
```

---

## 🟢 NEO4J (Graph Database)

### Recommended: Docker
⏱️ **Setup time:** 2 minutes  
✅ **Best for:** Easy setup  

```powershell
docker run -d --name neo4j -p 7474:7474 -p 7687:7687 `
  -e NEO4J_AUTH=neo4j/callistoai123 `
  neo4j:5.15-community
```

### Alternative: Local Download
📥 **Download:** https://neo4j.com/download-center/  
✅ **Best for:** Control freaks  
⏱️ **Setup time:** 20 minutes  

---

## 🟣 NODE.JS (Application Runtime) - REQUIRED

### Download Node.js LTS
📥 **Download:** https://nodejs.org/  
✅ **Get:** LTS version (v18 or v20)  
⏱️ **Setup time:** 5 minutes  

**Steps:**
1. Click "Download"
2. Run installer
3. Click Next → Install
4. **Restart PowerShell**

**Verify:**
```powershell
node --version
npm --version
```

---

## 🟤 JAVA (Optional - for local Kafka/Jenkins)

### Eclipse Temurin (OpenJDK)
📥 **Download:** https://adoptium.net/  
✅ **Get:** JDK 17 LTS  
⏱️ **Setup time:** 5 minutes  

**Verify:**
```powershell
java -version
```

---

## 🟠 KAFKA & ZOOKEEPER (Message Broker)

### Recommended: Docker Compose
⏱️ **Setup time:** 2 minutes  
✅ **Best for:** Simplicity  

```powershell
cd e:\CallistoAI-projects\Callisto-MVP
docker-compose -f docker-compose.kafka.yml up -d
```

### Alternative: Local Download
📥 **Download:** https://kafka.apache.org/downloads  
✅ **Get:** Latest binary  
⏱️ **Setup time:** 30+ minutes  

---

## 🔵 JENKINS (CI/CD - Optional)

### Recommended: Docker
⏱️ **Setup time:** 2 minutes  

```powershell
docker run -d -p 8080:8080 -p 50000:50000 `
  -v jenkins-data:/var/jenkins_home `
  jenkins/jenkins:lts-jdk17
```

### Alternative: Standalone for Windows
📥 **Download:** https://www.jenkins.io/download/  
✅ **Get:** Windows installer (.msi)  
⏱️ **Setup time:** 15 minutes  

---

## 🔐 VAULT (Secrets Management - Optional)

### Docker (Dev Mode)
⏱️ **Setup time:** 1 minute  

```powershell
docker run -d -p 8200:8200 `
  -e VAULT_DEV_ROOT_TOKEN_ID=dev-token `
  vault:latest
```

### Local Download
📥 **Download:** https://www.vaultproject.io/downloads  
✅ **Get:** Windows version  
⏱️ **Setup time:** 15 minutes  

---

## 🟦 GIT (Version Control - REQUIRED)

### Download Git for Windows
📥 **Download:** https://git-scm.com/  
✅ **Get:** Windows version  
⏱️ **Setup time:** 3 minutes  

**Verify:**
```powershell
git --version
```

---

## 🟩 DOCKER DESKTOP (Optional - for infrastructure)

### Download Docker Desktop (for Windows)
📥 **Download:** https://www.docker.com/products/docker-desktop  
✅ **Get:** Latest version  
⏱️ **Setup time:** 10 minutes  

**Verify:**
```powershell
docker --version
docker ps
```

---

## 🟪 VISUAL STUDIO CODE (Recommended IDE)

### Download VSCode
📥 **Download:** https://code.visualstudio.com/  
✅ **Get:** Windows version  
⏱️ **Setup time:** 5 minutes  

**Extensions to install:**
```powershell
code --install-extension ms-vscode.vscode-node-debug2
code --install-extension Neo4j.cypher-query-language  
code --install-extension redhat.vscode-yaml
```

---

## 📋 QUICK DOWNLOAD CHECKLIST

**Essential (Must Have):**
- [ ] Redis (Memurai): https://www.memurai.com/
- [ ] Node.js: https://nodejs.org/ (LTS)
- [ ] Docker (optional but recommended): https://www.docker.com/products/docker-desktop
- [ ] Git: https://git-scm.com/

**Recommended (Nice to Have):**
- [ ] VSCode: https://code.visualstudio.com/
- [ ] Java (if running local Kafka): https://adoptium.net/

**Optional (Can Skip):**
- [ ] Jenkins: https://www.jenkins.io/download/
- [ ] Vault: https://www.vaultproject.io/downloads

---

## ⚡ FASTEST SETUP (Copy & Paste Commands)

### 1. Download & Install Redis (Memurai)
```
Go to: https://www.memurai.com/
Click: Download
Run installer
Restart PowerShell
```

### 2. Verify Installation
```powershell
redis-cli ping
# Should print: PONG
```

### 3. Start Docker Services
```powershell
docker run -d --name neo4j -p 7474:7474 -p 7687:7687 `
  -e NEO4J_AUTH=neo4j/callistoai123 `
  neo4j:5.15-community

docker-compose -f docker-compose.kafka.yml up -d
```

### 4. Start Applications
```powershell
cd e:\CallistoAI-projects\Callisto-MVP
.\scripts\startup-all.ps1
```

### 5. Verify Everything
```powershell
.\scripts\health-check.ps1
```

---

## 📊 Summary Table

| Tool | Download | Type | Setup |
|------|----------|------|-------|
| **Redis** | https://www.memurai.com/ | Local | 5 min |
| **Node.js** | https://nodejs.org/ | Local | 5 min |
| **Neo4j** | Docker | Container | 2 min |
| **Kafka** | Docker Compose | Container | 2 min |
| **Docker** | https://docker.com/ | Local | 10 min |
| **Git** | https://git-scm.com/ | Local | 3 min |
| **Java** | https://adoptium.net/ | Local | 5 min |
| **Jenkins** | Docker | Container | 2 min |
| **VSCode** | https://code.visualstudio.com/ | Local | 5 min |

---

## ✅ What to Install First

**Priority 1 (Required - 10 minutes):**
1. Node.js → https://nodejs.org/
2. Redis → https://www.memurai.com/

**Priority 2 (Strongly Recommended - 5 minutes):**
3. Docker Desktop → https://docker.com/products/docker-desktop

**Priority 3 (Optional - 5 minutes):**
4. VSCode → https://code.visualstudio.com/
5. Git → https://git-scm.com/ (if not already installed)

---

## 🎯 Expected Output After Installation

```powershell
# Node.js
node --version
# v18.18.0 (or higher)

npm --version
# 9.8.1 (or higher)

# Redis
redis-cli ping
# PONG

# Docker
docker --version
# Docker version 24.x.x

# Git
git --version
# git version 2.x.x
```

---

## 💡 Installation Tips

### Tip 1: Download During Free Time
Large files like Docker (500MB+) take time to download.

### Tip 2: Use Stable/LTS Versions
- Node.js: Get LTS (not latest)
- Docker: Stable release
- Java: LTS version

### Tip 3: Always Restart PowerShell
After installing anything, restart PowerShell for PATH updates to take effect.

### Tip 4: Install in Order
1. Node.js first
2. Docker second
3. Everything else can be in any order

### Tip 5: Disable Antivirus During Install
Some installers conflict with antivirus software.

---

## 🆘 Troubleshooting Downloads

### Download is Slow
- Try from different network
- Download during off-peak hours
- Check ISP connection

### Installation Fails
- Run installer as Administrator
- Disable antivirus temporarily
- Check disk space (need 5GB+ free)
- Try again from fresh download

### After Install, Command Not Found
- **Restart PowerShell** (most common issue)
- Check PATH environment variable
- Reinstall the tool

---

## 📞 Getting Help

If stuck on installation:
1. Read installation guide for the specific tool
2. Search tool's official documentation
3. Check YouTube tutorials
4. Ask on StackOverflow (include error message)

---

## 🎉 Next Step

After downloading everything:
→ Follow: **LOCAL_SETUP_QUICK.md**

This will guide you through the actual setup process step-by-step.

