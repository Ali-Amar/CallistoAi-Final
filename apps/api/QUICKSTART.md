# CallistoAI API - Quick Start Guide

## 🚀 Getting Started in 5 Minutes

### Step 1: Install Dependencies

```powershell
cd api
npm install
```

### Step 2: Get OpenRouter API Key

1. Go to [OpenRouter](https://openrouter.ai/)
2. Sign up for a free account
3. Get your API key from the dashboard

### Step 3: Configure Environment

```powershell
# Copy example environment file
cp .env.example .env

# Edit .env and add your API key
notepad .env
```

**Required configuration:**
```env
OPENROUTER_API_KEY=sk-or-v1-your-key-here
```

### Step 4: Start Infrastructure

From the `workers` directory:

```powershell
cd ../workers
docker-compose up -d kafka zookeeper redis
```

Wait ~30 seconds for services to start.

### Step 5: Start API Server

```powershell
cd ../api
npm run dev
```

You should see:
```
🚀 CallistoAI API Server started
📡 Listening on port 3000
🌍 Environment: development
🤖 AI Model: minimax/minimax-m2:free
📊 Health check: http://localhost:3000/api/health
```

## 🧪 Test the API

### 1. Health Check

```powershell
curl http://localhost:3000/api/health
```

### 2. Trigger a Build

```powershell
curl -X POST http://localhost:3000/api/builds `
  -H "Content-Type: application/json" `
  -d '{
    "serviceName": "sample-service",
    "commitHash": "main",
    "environment": "development"
  }'
```

### 3. Chat with AI Agent

```powershell
curl -X POST http://localhost:3000/api/agent/chat `
  -H "Content-Type: application/json" `
  -d '{
    "message": "Should I deploy to production on Friday afternoon?"
  }'
```

## 📊 What Happens?

1. **API receives request** → Validates input
2. **LangGraph agent activates** → Analyzes build request with AI
3. **Cache check** → Queries Redis for similar builds
4. **Decision** → AI decides: build or skip
5. **Kafka publish** → Sends task to workers (if building)
6. **Workers consume** → Trigger Jenkins build
7. **Events stream** → Real-time status updates

## 🎯 Next Steps

- Read full [README.md](./README.md)
- Check [examples.ts](./src/examples.ts) for code samples
- Integrate with UI dashboard
- Connect to Jenkins via workers

## ❓ Troubleshooting

**Can't connect to Kafka/Redis?**
- Ensure Docker containers are running: `docker-compose ps`
- Check ports: Kafka (9092), Redis (6379)

**OpenRouter API errors?**
- Verify API key in `.env`
- Check your OpenRouter account has credits

**Port 3000 already in use?**
- Change `PORT` in `.env`

---

**You're ready! 🎉** Start building intelligent CI/CD pipelines with AI!
