# CallistoAI Workers - Integration Tests

This directory contains integration tests for the CallistoAI Workers system.

## Test Files

### `jenkins-integration.test.ts`
Comprehensive integration test for Jenkins API connectivity and build triggering.

**What it tests:**
1. ✅ Jenkins Connectivity - Verifies Jenkins is accessible
2. ✅ CSRF Crumb Retrieval - Tests CSRF protection handling
3. ✅ Job Existence Check - Checks if the pipeline job exists
4. ✅ Job Creation - Creates Jenkins job via API if it doesn't exist
5. ✅ Build Triggering - Triggers a parameterized build
6. ✅ Build Status - Retrieves build status and information
7. ✅ Kafka Connectivity - Tests Kafka producer connection
8. ✅ Kafka Build Task - Sends a build task message to Kafka

**Sample Service Integration:**
- Uses the sample project at `E:\CallistoAI-projects\Callisto-MVP\sample-service`
- Creates a complete Jenkins pipeline job for the sample-service
- Triggers builds with realistic parameters (commit hash, environment, etc.)

## Running Tests

### Quick Start
```bash
# Run the Jenkins integration test
npm test

# Or specifically run Jenkins tests
npm run test:jenkins
```

### Prerequisites
Before running tests, ensure the following services are running:

1. **Jenkins** (localhost:8080)
   ```bash
   docker-compose up -d jenkins
   ```

2. **Kafka** (localhost:9092)
   ```bash
   docker-compose up -d kafka zookeeper
   ```

3. **Environment Variables** (.env file)
   ```bash
   JENKINS_URL=http://localhost:8080
   JENKINS_USERNAME=admin
   JENKINS_API_TOKEN=your_jenkins_api_token
   KAFKA_BROKERS=localhost:9092
   ```

### Getting Jenkins API Token
1. Open Jenkins: http://localhost:8080
2. Click your username (top right) → Configure
3. Scroll to "API Token" section
4. Click "Add new Token" → Generate
5. Copy the token and add to `.env` file

## Test Output

The test suite provides detailed output including:

```
🧪 CallistoAI Jenkins Integration Tests
════════════════════════════════════════════════════════════════════════════════
📍 Jenkins URL: http://localhost:8080
👤 Username: admin
📁 Sample Service: E:\CallistoAI-projects\Callisto-MVP\sample-service
════════════════════════════════════════════════════════════════════════════════

🔍 Test 1: Jenkins Connectivity
────────────────────────────────────────────────────────────────────────────────
✅ Jenkins is accessible
   Version: 2.x.x
   Mode: NORMAL
   Jobs: 5

🔍 Test 2: CSRF Crumb Retrieval
────────────────────────────────────────────────────────────────────────────────
✅ CSRF crumb retrieved successfully
   Field: Jenkins-Crumb
   Crumb: a1b2c3d4e5f6g7h8...

... (more test output)

════════════════════════════════════════════════════════════════════════════════
📊 TEST SUMMARY
════════════════════════════════════════════════════════════════════════════════

Total Tests: 8
✅ Passed: 8
❌ Failed: 0
Success Rate: 100.0%
```

## Troubleshooting

### Test Failures

**Jenkins Connection Failed**
```
❌ Failed to connect to Jenkins
   Error: connect ECONNREFUSED 127.0.0.1:8080
```
**Solution:** Start Jenkins with `docker-compose up -d jenkins`

**Authentication Failed**
```
❌ Failed to trigger build
   Status: 401
```
**Solution:** Check your Jenkins credentials in `.env` file

**CSRF Crumb Issues**
```
❌ No valid crumb was included in the request
```
**Solution:** The test handles this automatically, but you can disable CSRF in Jenkins for testing:
- Go to Manage Jenkins → Configure Global Security
- Uncheck "Prevent Cross Site Request Forgery exploits" (testing only!)

**Kafka Connection Failed**
```
❌ Failed to connect to Kafka
   Error: Connection timeout
```
**Solution:** Start Kafka with `docker-compose up -d kafka zookeeper`

## What the Tests Verify

### Jenkins API Integration ✅
- REST API connectivity
- Authentication with API token
- CSRF protection handling
- Job creation via XML configuration
- Parameterized build triggering
- Build status retrieval

### Sample Service Build ✅
- Uses real project structure at `E:\CallistoAI-projects\Callisto-MVP\sample-service`
- Creates pipeline with all required parameters:
  - SERVICE name
  - COMMIT_HASH (git reference)
  - ENVIRONMENT (development/staging/production)
  - DOCKER_TAG
  - SKIP_TESTS flag
  - BUILD_AGENT identifier
- Simulates real-world build workflow

### Kafka Integration ✅
- Producer connection
- Message publishing to `build_task` topic
- Build task serialization
- Event-driven architecture validation

## Next Steps After Tests Pass

1. **View Jenkins Job**
   - Open http://localhost:8080
   - Find `callisto-sample-service-pipeline` job
   - Check build history and console output

2. **Start Worker**
   ```bash
   npm run dev
   ```

3. **Send More Build Tasks**
   - Worker will consume from Kafka `build_task` topic
   - Automatically trigger Jenkins builds
   - Publish events to `build_events` topic

4. **Monitor System**
   - Check worker logs for processing
   - View Jenkins build console
   - Monitor Kafka topics for events

## Test Development

### Adding New Tests

1. Create test file in `src/test/` directory
2. Import test utilities from `jenkins-integration.test.ts`
3. Add test script to `package.json`
4. Document in this README

### Test Structure

```typescript
class MyIntegrationTest {
  private results: TestResult[] = [];

  async runAllTests(): Promise<void> {
    await this.testFeature1();
    await this.testFeature2();
    this.printSummary();
  }

  private async testFeature1(): Promise<void> {
    const startTime = Date.now();
    try {
      // Test logic
      this.results.push({
        name: 'Feature 1',
        success: true,
        message: 'Test passed',
        duration: Date.now() - startTime
      });
    } catch (error) {
      // Error handling
    }
  }
}
```

## CI/CD Integration

These tests can be integrated into CI/CD pipelines:

```yaml
# Example GitHub Actions workflow
- name: Run Integration Tests
  run: |
    docker-compose up -d
    npm test
    docker-compose down
```

## Support

For issues or questions:
1. Check the main README.md
2. Review `workers.context.md` for project context
3. Check Jenkins and Kafka logs
4. Verify environment configuration
