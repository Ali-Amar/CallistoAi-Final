# CallistoAI CLI Documentation

## Overview

The CallistoAI CLI provides command-line access to the CallistoAI platform, enabling developers to:

- **Chat** with the AI assistant for help with development tasks
- **Build** projects using the automated build system
- **Test** applications with comprehensive test suites
- **Deploy** to GCP (Cloud Run, GKE, App Engine)
- **Manage Pipelines** with YAML-based configuration

## Installation

```bash
# From the cli directory
npm install
npm run build

# Link globally for development
npm link
```

## Quick Start

```bash
# Initialize a new project
callisto init

# Start interactive chat
callisto chat

# Run a build
callisto build -i

# Deploy to staging
callisto deploy --env staging
```

## Commands

### `callisto init`

Initialize a new CallistoAI project with a `callisto.yaml` configuration file.

```bash
# Interactive initialization
callisto init

# Quick init with defaults
callisto init -y

# Use a template
callisto init --template microservices

# Force overwrite existing config
callisto init --force
```

**Options:**
- `-y, --yes` - Use default values without prompting
- `-t, --template <template>` - Use a template (basic, microservices, monolith)
- `-f, --force` - Overwrite existing callisto.yaml

---

### `callisto chat`

Start an interactive chat session with the CallistoAI assistant.

```bash
# Start interactive chat
callisto chat

# Send a single message
callisto chat -m "How do I deploy to Cloud Run?"

# Use WebSocket for real-time chat
callisto chat --websocket

# Provide context
callisto chat --context "Working on a Node.js API"
```

**Options:**
- `-m, --message <message>` - Send a single message (non-interactive)
- `-c, --context <context>` - Provide context for the conversation
- `-s, --stream` - Enable streaming responses (default: true)
- `--no-stream` - Disable streaming responses
- `-w, --websocket` - Use WebSocket for real-time chat

**Chat Commands:**
- `/help` - Show available commands
- `/clear` - Clear chat history
- `/context <text>` - Set conversation context
- `/history` - Show chat history
- `/save [filename]` - Save conversation
- `/build` - Quick trigger a build
- `/test` - Quick run tests
- `/deploy` - Quick trigger deployment
- `/status` - Check system status
- `/exit` - Exit chat

---

### `callisto build`

Trigger and manage builds.

```bash
# Trigger a build
callisto build -p my-project -b main

# Interactive build
callisto build -i

# Watch build progress
callisto build -p my-project --watch

# Check build status
callisto build status <buildId>

# List recent builds
callisto build list

# Get build logs
callisto build logs <buildId> --follow

# Cancel a build
callisto build cancel <buildId>
```

**Options:**
- `-p, --project <projectId>` - Project ID
- `-b, --branch <branch>` - Git branch to build (default: main)
- `-c, --commit <hash>` - Specific commit hash to build
- `-e, --env <environment>` - Target environment (default: development)
- `-w, --watch` - Watch build progress
- `-i, --interactive` - Interactive mode

---

### `callisto test`

Run and manage tests.

```bash
# Run tests
callisto test -p my-project -t unit,integration

# Interactive test mode
callisto test -i

# Run with coverage
callisto test --coverage

# Run in parallel
callisto test --parallel

# Check test status
callisto test status <testRunId>

# Get detailed results
callisto test results <testRunId> --verbose

# View coverage report
callisto test coverage <testRunId>

# View test history
callisto test history
```

**Options:**
- `-p, --project <projectId>` - Project ID
- `-t, --types <types>` - Test types (unit, integration, e2e)
- `-c, --coverage` - Enable code coverage
- `--parallel` - Run tests in parallel
- `-w, --watch` - Watch test progress
- `-i, --interactive` - Interactive mode

---

### `callisto deploy`

Deploy applications to cloud platforms.

```bash
# Deploy to development
callisto deploy -p my-project --env development

# Deploy to production (with confirmation)
callisto deploy --env production

# Interactive deployment
callisto deploy -i

# Dry run (preview without deploying)
callisto deploy --dry-run

# Specify platform
callisto deploy --platform gke --strategy microservices

# Watch deployment
callisto deploy --watch

# Check deployment status
callisto deploy status <deploymentId>

# Rollback deployment
callisto deploy rollback <deploymentId> --reason "Bug found"

# View deployment logs
callisto deploy logs <deploymentId> --follow

# Check health
callisto deploy health <deploymentId>

# Scale deployment
callisto deploy scale <deploymentId> --min 2 --max 10
```

**Options:**
- `-p, --project <projectId>` - Project ID
- `-e, --env <environment>` - Target environment (default: development)
- `-s, --strategy <strategy>` - Deployment strategy (monolith/microservices)
- `--platform <platform>` - Cloud platform (cloudrun/gke/appengine/compute)
- `-b, --branch <branch>` - Git branch (default: main)
- `-w, --watch` - Watch deployment progress
- `-i, --interactive` - Interactive mode
- `--dry-run` - Preview without deploying

---

### `callisto pipeline`

Run and manage CI/CD pipelines.

```bash
# Run pipeline from callisto.yaml
callisto pipeline

# Specify config file
callisto pipeline -c ./path/to/callisto.yaml

# Target specific environment
callisto pipeline --env production

# Dry run
callisto pipeline --dry-run

# Watch progress
callisto pipeline --watch

# Check pipeline status
callisto pipeline status <pipelineId>

# List recent pipelines
callisto pipeline list

# Cancel a pipeline
callisto pipeline cancel <pipelineId>

# Validate configuration
callisto pipeline validate

# Show configuration
callisto pipeline show
```

**Options:**
- `-c, --config <path>` - Path to callisto.yaml
- `-e, --env <environment>` - Target environment
- `-w, --watch` - Watch pipeline progress
- `--dry-run` - Show what would run without executing

---

### `callisto config`

Manage CLI configuration.

```bash
# Get a config value
callisto config get apiUrl

# Set a config value
callisto config set apiUrl http://localhost:3000

# Set API key
callisto config set apiKey sk-your-api-key

# List all config
callisto config list

# Reset to defaults
callisto config reset

# Show config file path
callisto config path

# Validate configuration
callisto config validate
```

**Configuration Keys:**
- `apiUrl` - CallistoAI API URL
- `apiKey` - API authentication key
- `defaultEnvironment` - Default deployment environment
- `defaultPlatform` - Default cloud platform
- `autoUpdate` - Auto-update CLI (boolean)
- `colorOutput` - Enable colored output (boolean)
- `verbose` - Verbose logging (boolean)

---

### `callisto status`

Check system and service status.

```bash
# Show overall status
callisto status

# Show all status information
callisto status --all

# Output as JSON
callisto status --json

# Check services
callisto status services

# Run health checks
callisto status health

# Check API connectivity
callisto status api

# Show active deployments
callisto status deployments --env production

# Show recent builds
callisto status builds

# Show recent tests
callisto status tests
```

**Options:**
- `-a, --all` - Show all status information
- `-j, --json` - Output as JSON

---

## Configuration File (callisto.yaml)

The `callisto.yaml` file defines your project's pipeline and deployment configuration.

### Example Configuration

```yaml
version: "1.0"
name: my-project
description: My CallistoAI managed project

repository:
  url: https://github.com/username/my-project
  defaultBranch: main

environments:
  development:
    platform: cloudrun
    region: us-central1
  production:
    platform: gke
    region: us-central1
    autoScale:
      minInstances: 2
      maxInstances: 10

pipeline:
  stages:
    - name: build
      type: build
    - name: test
      type: test
      dependsOn: [build]
    - name: deploy
      type: deploy
      dependsOn: [test]
      onFailure: rollback

deploy:
  strategy: microservices
  services:
    - name: api
      path: ./api
      port: 3000
    - name: web
      path: ./ui
      port: 8080
```

### Configuration Sections

1. **version** - Config file version (required)
2. **name** - Project name (required)
3. **repository** - Git repository settings
4. **environments** - Deployment environment configs
5. **pipeline** - CI/CD pipeline stages
6. **deploy** - Deployment strategy and services
7. **notifications** - Alert configuration

---

## Environment Variables

The CLI supports environment variable substitution in `callisto.yaml`:

```yaml
notifications:
  slack:
    webhook: ${SLACK_WEBHOOK_URL}
```

Required environment variables:
- `CALLISTO_API_KEY` - API authentication (or use `callisto config set apiKey`)

Optional:
- `CALLISTO_API_URL` - Override API URL
- `SLACK_WEBHOOK_URL` - Slack notifications

---

## Troubleshooting

### Cannot connect to API

```bash
# Check API connectivity
callisto status api

# Verify API URL
callisto config get apiUrl

# Update API URL
callisto config set apiUrl http://localhost:3000
```

### Authentication failed

```bash
# Set your API key
callisto config set apiKey YOUR_API_KEY

# Validate config
callisto config validate
```

### No callisto.yaml found

```bash
# Initialize a new project
callisto init

# Or specify config path
callisto pipeline -c ./config/callisto.yaml
```

---

## Development

```bash
# Install dependencies
cd cli
npm install

# Build TypeScript
npm run build

# Run in development mode
npm run dev

# Link globally
npm link

# Run tests
npm test
```

---

## Support

- Documentation: https://callistoai.dev/docs
- Issues: https://github.com/your-org/callisto/issues
- Chat: Use `callisto chat` for AI assistance
