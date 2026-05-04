# MCP Inspector Launch Script
# This script starts the MCP Inspector to test CallistoAI MCP Server tools

Write-Host "🔍 Starting MCP Inspector..." -ForegroundColor Green
Write-Host ""

# Check if Docker services are running
Write-Host "📋 Checking Docker services..." -ForegroundColor Yellow
$services = docker ps --format "table {{.Names}}\t{{.Status}}" | Select-String "callisto"

if ($services) {
    Write-Host "✅ Docker services running:" -ForegroundColor Green
    docker ps --format "table {{.Names}}\t{{.Status}}" | Select-String "callisto"
} else {
    Write-Host "❌ Docker services not running. Starting them..." -ForegroundColor Red
    Write-Host "Run: cd ../workers; docker-compose up -d" -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "🏗️ Building MCP server..." -ForegroundColor Yellow
npm run build

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Build failed!" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "✅ Build complete!" -ForegroundColor Green
Write-Host ""
Write-Host "🚀 Starting MCP Inspector..." -ForegroundColor Cyan
Write-Host "📡 Inspector will open at: http://localhost:5173" -ForegroundColor Cyan
Write-Host ""
Write-Host "Available tools (32 total):" -ForegroundColor Yellow
Write-Host "  ├─ Jenkins Tools (12): trigger_build, get_job_status, etc." -ForegroundColor Gray
Write-Host "  ├─ Neo4j Tools (10): query_graph, add_node, etc." -ForegroundColor Gray
Write-Host "  ├─ Kafka Tools (6): publish_event, consume_messages, etc." -ForegroundColor Gray
Write-Host "  └─ Redis Tools (4): cache_artifact, get_cached_artifact, etc." -ForegroundColor Gray
Write-Host ""
Write-Host "Press Ctrl+C to stop the inspector" -ForegroundColor Yellow
Write-Host ""

# Launch inspector
npx @modelcontextprotocol/inspector .mcp.json
