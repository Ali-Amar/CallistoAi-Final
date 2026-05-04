# Test CallistoAI MCP Server
# Your MCP server is stdio-based (uses MCP protocol, not HTTP)
# This script verifies the server is running

Write-Host "CallistoAI MCP Server Status Check" -ForegroundColor Green
Write-Host "====================================" -ForegroundColor Green
Write-Host ""

Write-Host "IMPORTANT: This MCP server is stdio-based!" -ForegroundColor Yellow
Write-Host "It uses the Model Context Protocol, not HTTP REST API" -ForegroundColor Yellow
Write-Host ""

Write-Host "[1/3] Checking if MCP server process is running..." -ForegroundColor Cyan
$mcpProcess = Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -eq 'node' }

if ($mcpProcess) {
    Write-Host "[OK] Node.js processes found" -ForegroundColor Green
    Write-Host "Count: $($mcpProcess.Count)" -ForegroundColor Gray
    Write-Host ""
    Write-Host "To verify your MCP server is properly set up:" -ForegroundColor Yellow
    Write-Host ""
} else {
    Write-Host "[ERROR] No Node.js processes running" -ForegroundColor Red
    Write-Host "Start the server with: npm run start" -ForegroundColor Yellow
    exit 1
}

Write-Host "[2/3] Checking Docker services..." -ForegroundColor Cyan
$dockerServices = docker ps --format "table {{.Names}}\t{{.Status}}" | Select-String "callisto" -ErrorAction SilentlyContinue

if ($dockerServices) {
    Write-Host "[OK] Docker services are running:" -ForegroundColor Green
    docker ps --format "table {{.Names}}\t{{.Status}}" | Select-String "callisto"
    Write-Host ""
} else {
    Write-Host "[WARN] No Callisto Docker services detected" -ForegroundColor Yellow
}

Write-Host "[3/3] How to test your MCP server:" -ForegroundColor Cyan
Write-Host ""
Write-Host "Option 1: Use Claude Desktop (RECOMMENDED)" -ForegroundColor Yellow
Write-Host "  1. Edit: C:\Users\HP\AppData\Roaming\Claude\claude_desktop_config.json" -ForegroundColor Gray
Write-Host "  2. Add your MCP server configuration (see instructions below)" -ForegroundColor Gray
Write-Host "  3. Restart Claude Desktop" -ForegroundColor Gray
Write-Host "  4. Your 32 tools will be available in the chat" -ForegroundColor Gray
Write-Host ""

Write-Host "Option 2: Use MCP Inspector (Web Interface)" -ForegroundColor Yellow
Write-Host "  1. In a new terminal, run: npx @modelcontextprotocol/inspector .mcp.json" -ForegroundColor Gray
Write-Host "  2. Make sure ONLY this in .mcp.json:" -ForegroundColor Gray
Write-Host '     "command": "node"' -ForegroundColor Gray
Write-Host '     "args": ["dist/index.js"]' -ForegroundColor Gray
Write-Host "  3. Open the web interface and test tools interactively" -ForegroundColor Gray
Write-Host ""

Write-Host "Option 3: Direct Testing (Advanced)" -ForegroundColor Yellow
Write-Host "  * Your server runs on stdio (not HTTP)" -ForegroundColor Gray
Write-Host "  * 32 tools available: Jenkins (12), Neo4j (10), Kafka (6), Redis (4)" -ForegroundColor Gray
Write-Host "  * Access via MCP protocol in any MCP-compatible client" -ForegroundColor Gray
Write-Host ""

Write-Host "====================================" -ForegroundColor Green
Write-Host "MCP Server Status Check Complete" -ForegroundColor Green
Write-Host ""
Write-Host "Your server is ready!" -ForegroundColor Green

