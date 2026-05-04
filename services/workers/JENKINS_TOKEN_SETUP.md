# 🔑 Jenkins API Token Setup Guide

Your Jenkins is already running at `http://localhost:8080` (container: `callisto-jenkins`)

## Step 1: Access Jenkins UI

Open in your browser: **http://localhost:8080**

---

## Step 2: Log In

If you don't remember your credentials, you can reset the admin password:

```powershell
# Option A: Check if you have credentials in browser saved passwords

# Option B: Reset admin password
docker exec -it callisto-jenkins bash
cat > /var/jenkins_home/users/admin_*/config.xml << 'EOF'
<?xml version='1.1' encoding='UTF-8'?>
<user>
  <fullName>admin</fullName>
  <properties>
    <jenkins.security.ApiTokenProperty/>
    <hudson.security.HudsonPrivateSecurityRealm_-Details>
      <passwordHash>#jbcrypt:$2a$10$DdaWzN64JgUtLdvxWIflcuQu2fgrrMSAMabF5TSrGK5nXitqK9ZMS</passwordHash>
    </hudson.security.HudsonPrivateSecurityRealm_-Details>
  </properties>
</user>
EOF
exit

# Restart Jenkins
docker restart callisto-jenkins

# Wait 30 seconds, then login with:
# Username: admin
# Password: admin123
```

---

## Step 3: Generate API Token

1. **Click your username** (top right corner) → **Configure**

2. **Scroll down to "API Token"** section

3. **Click "Add new Token"**
   - Name: `callisto-workers`
   - Click "Generate"

4. **COPY THE TOKEN** (you won't see it again!)
   - It looks like: `11234567890abcdef1234567890abcdef`

---

## Step 4: Update `.env` File

Replace the contents of `workers\.env` with this:

```bash
# CallistoAI Workers Configuration

# Jenkins Configuration - REAL CREDENTIALS
JENKINS_URL=http://localhost:8080
JENKINS_USERNAME=admin
JENKINS_API_TOKEN=PASTE_YOUR_TOKEN_HERE  # Replace with token from Step 3
JENKINS_MOCK_MODE=false  # Use real Jenkins, not mock mode
JENKINS_TIMEOUT=30000
JENKINS_RETRY_ATTEMPTS=3
JENKINS_RETRY_DELAY=2000

# Kafka Configuration  
KAFKA_BROKERS=localhost:9092
KAFKA_CLIENT_ID=callisto-workers
KAFKA_CONSUMER_GROUP_ID=callisto-build-workers
KAFKA_BUILD_TASK_TOPIC=build_task
KAFKA_BUILD_EVENT_TOPIC=build_events

# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_DATABASE=0
REDIS_KEY_PREFIX=callisto:

# Worker Configuration
WORKER_POLL_INTERVAL=5000
WORKER_BUILD_TIMEOUT=300000
WORKER_MAX_CONCURRENT_BUILDS=5
WORKER_HEALTH_CHECK_INTERVAL=30000

# Logging Configuration
LOG_LEVEL=info
LOG_ENABLE_FILE=true
LOG_DIRECTORY=logs
NODE_ENV=development
```

---

## Step 5: Install Required Jenkins Plugins

Your test jobs need certain plugins. Go to **Manage Jenkins** → **Plugins** → **Available**

Search and install these:
- ✅ **Pipeline** (should already be installed)
- ✅ **JUnit Plugin** (for test reports)
- ✅ **Code Coverage API** (for coverage reports)
- ✅ **Git Plugin** (if testing from Git repos)

Click **Install without restart**

---

## Step 6: Test the Connection

```powershell
# Restart workers with new token
cd workers
npm run dev
```

**Expected logs:**
```
✅ Jenkins health check succeeded
✅ Build Worker started successfully
✅ Test Worker started successfully
```

---

## Step 7: Trigger a Test

```powershell
$uri = "http://localhost:3000/api/tests"
$headers = @{ "Content-Type" = "application/json" }
$body = @{
    serviceName = "sample-service"
    testType    = "unit"
    environment = "test"
} | ConvertTo-Json

Invoke-RestMethod -Uri $uri -Method Post -Headers $headers -Body $body
```

**Expected worker logs:**
```
🧪 Processing test task
Creating Jenkins test job: sample-service-test-unit
✅ Jenkins test job created successfully
Build triggered for sample-service-test-unit
```

---

## 🐛 Troubleshooting

### **Error: "401 Unauthorized"**
- Wrong API token
- Regenerate token in Jenkins UI
- Update `.env` and restart workers

### **Error: "500 Internal Server Error"**
- Check Jenkins logs: `docker logs callisto-jenkins`
- Might be missing plugins (see Step 5)
- Job configuration might be invalid

### **Error: "Connection refused"**
- Jenkins not running
- Run: `docker start callisto-jenkins`

---

## 🎯 Quick Reference

```powershell
# Check Jenkins is running
docker ps | Select-String jenkins

# View Jenkins logs
docker logs callisto-jenkins --tail 50

# Restart Jenkins
docker restart callisto-jenkins

# Access Jenkins UI
start http://localhost:8080

# Test API connection
$cred = "admin:YOUR_TOKEN"
$encodedCred = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes($cred))
$headers = @{ Authorization = "Basic $encodedCred" }
Invoke-RestMethod -Uri "http://localhost:8080/api/json" -Headers $headers
```

---

**Next:** After you get your API token, I'll update your `.env` file for you!
