#!/usr/bin/env powershell
# CallistoAI - Complete Docker Build Script
# Builds all custom Docker images in the correct order

param(
    [switch]$SkipInstall = $false,
    [switch]$SkipBuild = $false,
    [switch]$NoCache = $false,
    [string]$Registry = "localhost"
)

$ErrorActionPreference = "Stop"

Write-Host "======================================" -ForegroundColor Cyan
Write-Host "CallistoAI - Complete Docker Build" -ForegroundColor Cyan
Write-Host "======================================" -ForegroundColor Cyan
Write-Host ""

$projectRoot = (Get-Location).Path
if (-not (Test-Path ".")) {
    $projectRoot = Split-Path -Parent $PSCommandPath
}
if ([string]::IsNullOrEmpty($projectRoot)) {
    $projectRoot = Get-Location
}
if (-not (Test-Path (Join-Path $projectRoot "workers"))) {
    Write-Host "Error: Script must be run from project root" -ForegroundColor Red
    exit 1
}

$buildImages = @(
    @{
        Name = "callisto-workers"
        Path = "workers"
        Tag = "latest"
        Description = "Workers - Kafka consumer for task execution"
    },
    @{
        Name = "callisto-mcp-server"
        Path = "mcp-server"
        Tag = "latest"
        Description = "MCP Server - LLM tool exposure"
    },
    @{
        Name = "callisto-vault"
        Path = "docker-vault-init"
        Tag = "latest"
        Description = "Vault - Secrets management"
    },
    @{
        Name = "docker-mcp-gateway"
        Path = "docker-mcp-gateway"
        Tag = "latest"
        Description = "MCP Gateway - Connection pooling and caching"
    },
    @{
        Name = "callisto-api"
        Path = "api"
        Tag = "latest"
        Description = "API Server - Business logic and orchestration"
    }
)

# Helper function to build image
function Build-Image {
    param(
        [string]$ImageName,
        [string]$ImagePath,
        [string]$ImageTag,
        [string]$Description
    )
    
    Write-Host ""
    Write-Host "=======================================" -ForegroundColor Cyan
    Write-Host "Building: $ImageName" -ForegroundColor Yellow
    Write-Host "Description: $Description" -ForegroundColor Gray
    Write-Host "Location: $ImagePath" -ForegroundColor Gray
    Write-Host "=======================================" -ForegroundColor Cyan
    Write-Host ""
    
    $imagePath = Join-Path $projectRoot $ImagePath
    
    if (-not (Test-Path $imagePath)) {
        Write-Host "WARNING: Directory not found: $imagePath" -ForegroundColor Yellow
        return $false
    }
    
    # Step 1: Install dependencies (if npm project)
    if ((Test-Path (Join-Path $imagePath "package.json")) -and -not $SkipInstall) {
        Write-Host "Installing dependencies..." -ForegroundColor Cyan
        Push-Location $imagePath
        
        if (Test-Path "node_modules") {
            Write-Host "   SKIP node_modules already exists" -ForegroundColor Gray
        }
        else {
            npm install
            if ($LASTEXITCODE -ne 0) {
                Write-Host "   FAIL npm install failed" -ForegroundColor Red
                Pop-Location
                return $false
            }
            Write-Host "   OK Dependencies installed" -ForegroundColor Green
        }
        
        # Step 2: Build TypeScript (if needed)
        if ((Test-Path "tsconfig.json") -and -not $SkipBuild) {
            Write-Host "Building TypeScript..." -ForegroundColor Cyan
            npm run build
            if ($LASTEXITCODE -ne 0) {
                Write-Host "   FAIL Build failed" -ForegroundColor Red
                Pop-Location
                return $false
            }
            Write-Host "   OK Build complete" -ForegroundColor Green
        }
        
        Pop-Location
    }
    
    # Step 3: Build Docker image
    Write-Host "Building Docker image..." -ForegroundColor Cyan
    
    $fullImageName = "$Registry/$ImageName`:$ImageTag"
    $buildArgs = @("build", "-t", $fullImageName)
    
    if ($NoCache) {
        $buildArgs += "--no-cache"
    }
    
    $buildArgs += $imagePath
    
    & docker @buildArgs
    
    if ($LASTEXITCODE -ne 0) {
        Write-Host "   FAIL Docker build failed" -ForegroundColor Red
        return $false
    }
    
    Write-Host "   OK Image built successfully: $fullImageName" -ForegroundColor Green
    return $true
}

# Main build loop
$successCount = 0
$failureCount = 0

foreach ($image in $buildImages) {
    if (Build-Image -ImageName $image.Name -ImagePath $image.Path -ImageTag $image.Tag -Description $image.Description) {
        $successCount++
    }
    else {
        $failureCount++
    }
}

# Summary
Write-Host ""
Write-Host "=======================================" -ForegroundColor Cyan
Write-Host "Build Summary" -ForegroundColor Cyan
Write-Host "=======================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "Successful: $successCount" -ForegroundColor Green
Write-Host "Failed: $failureCount" -ForegroundColor Red
Write-Host ""

if ($failureCount -gt 0) {
    Write-Host "Some builds failed. Please check the errors above." -ForegroundColor Red
    exit 1
}

# List all built images
Write-Host "All Built Images:" -ForegroundColor Cyan
Write-Host ""
docker images | Where-Object { $_ -match "(callisto|docker-mcp)" } | ForEach-Object {
    Write-Host "   $_" -ForegroundColor Gray
}

Write-Host ""
Write-Host "All images built successfully!" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "1. Start infrastructure: cd workers; docker-compose up -d" -ForegroundColor Gray
Write-Host "2. Check status: docker-compose ps" -ForegroundColor Gray
Write-Host "3. View logs: docker logs SERVICE_NAME" -ForegroundColor Gray
Write-Host ""
