# CallistoAI Architecture Decision Agent - Complete Documentation Index

**Version**: 1.0  
**Date**: April 12, 2026  
**Status**: Ready for Production Testing

---

## 📚 Documentation Files Overview

This directory contains **4 comprehensive documents** covering the Architecture Decision Agent:

### 1. **ARCHITECTURE_DECISION_AGENT_COMPLETE_GUIDE.md** (Main Reference)
   - **Purpose**: Complete technical specification and design document
   - **Length**: 500+ lines
   - **Covers**:
     - System architecture and integration points
     - All 7 API endpoints with full specifications
     - Input/output parameter documentation
     - 55+ exhaustive test cases (TC-001 through TC-055)
     - Edge cases and error scenarios
     - LLM integration details
     - Neo4j persistence model
     - Deployment strategy reference (22 architecture types)
   - **Use When**: Understanding architecture, implementation details, or design decisions

### 2. **ARCHITECTURE_AGENT_POSTMAN_COLLECTION.md** (Testing Guide)
   - **Purpose**: Ready-to-use Postman test collection with executable tests
   - **Length**: 350+ lines
   - **Covers**:
     - Complete Postman collection JSON (copy-paste)
     - 23 individual test cases with pre-built assertions
     - Test organization by feature area (7 folders)
     - Performance benchmarks
     - Error handling validation
     - Expected test results summary table
   - **Use When**: Running tests in Postman or CI/CD pipeline

### 3. **TEST_EXECUTION_SCENARIOS.md** (Hands-on Examples)
   - **Purpose**: Real-world test execution examples with curl commands
   - **Length**: 400+ lines
   - **Covers**:
     - Step-by-step execution walkthroughs
     - 7 complete test scenarios with expected outputs
     - Microservices detection example
     - Agentic AI detection example
     - Serverless application example
     - Error handling examples
     - Performance testing procedures
     - Workflow integration test
     - Debugging & troubleshooting guide
     - Success criteria checklist
   - **Use When**: Executing tests manually or understanding real project scenarios

### 4. **README.md** (This File - Navigation)
   - **Purpose**: Index and quick reference guide
   - **Contents**: File overview, quick links, and navigation

---

## 🎯 Quick Navigation

### I Want To...

#### **Understand the Architecture**
→ Read: [ARCHITECTURE_DECISION_AGENT_COMPLETE_GUIDE.md](#system-architecture)
- Section: "System Architecture & Integration"
- Section: "Architecture Detection Flow"

#### **Test Everything in Postman**
→ Use: [ARCHITECTURE_AGENT_POSTMAN_COLLECTION.md](#postman-collection-json)
- Copy JSON collection
- Import into Postman
- Run tests

#### **Run Manual Tests with curl**
→ Follow: [TEST_EXECUTION_SCENARIOS.md](#-test-scenario-1-microservices-project-detection)
- Pick a scenario
- Copy curl commands
- Verify expected outputs

#### **Understand All API Endpoints**
→ Review: [ARCHITECTURE_DECISION_AGENT_COMPLETE_GUIDE.md](#complete-api-endpoints)
- Sections 1-7 detail each endpoint
- Includes request/response examples

#### **Find Specific Test Case**
→ Search: [ARCHITECTURE_DECISION_AGENT_COMPLETE_GUIDE.md](#exhaustive-test-cases)
- Organized as TC-001 through TC-055
- Grouped by feature area

---

## 📋 Architecture Decision Agent - 30-Second Summary

**What it does**: Analyzes source code projects to automatically detect their architecture pattern (monolithic, microservices, serverless, RAG, agentic AI, etc.) and generates tailored deployment strategies.

**How it works**:
1. Scans project files recursively
2. Detects 22+ architecture patterns based on file signatures & dependencies
3. Weights signals and ranks them using MaxHeap
4. Invokes LLM (OpenRouter) for reasoning
5. Persists report to Neo4j
6. Returns complete deployment strategy

**Key Outputs**:
- Detected architectures (ranked by score)
- Primary architecture with confidence %
- LLM reasoning explanation
- Deployment strategy (build steps, tools, CI/CD config)
- Secondary architectures (alternatives)

**Integration**: Used as the "Analyze" step in full deployment workflows

---

## 🔗 API Endpoints Summary

| Method | Endpoint | Purpose | Response Time |
|--------|----------|---------|---|
| POST | `/analysis/architecture/:projectId` | **Detect** architecture | 2-3s |
| GET | `/analysis/architecture/:projectId` | **Retrieve** cached report | <1s |
| POST | `/analysis/scan/:projectId` | **Scan** code graph | 3-5s |
| GET | `/analysis/graph/:projectId` | **Get** full code graph | <1s |
| GET | `/analysis/graph/:projectId/summary` | **Get** graph summary for LLM | <1s |
| GET | `/analysis/languages/:projectId` | **Detect** languages & frameworks | <1s |
| GET | `/analysis/strategies` | **Get** all 22 deployment strategies | <1s |

---

## 🏗️ Architecture Types Supported (22+)

**Core Architectures**:
- Monolithic
- Modular Monolith
- Layered
- Microkernel
- Microservices
- Serverless
- Service Mesh
- Event-Driven

**AI/ML Architectures**:
- Agentic AI
- RAG (Retrieval-Augmented Generation)
- MaaS (Model-as-a-Service)
- AI-RAN (AI-enabled Radio Access Networks)

**Advanced Patterns**:
- Cell-Based
- Data Mesh
- Edge Computing
- Lambda-Kappa (Dual-Mode Processing)
- Micro-Frontends
- Islands
- JAMStack

---

## 📊 Test Coverage Summary

| Category | Test Cases | File | Status |
|----------|-----------|------|--------|
| Core Detection | TC-001 to TC-010 | Complete Guide | ✅ 10 tests |
| Confidence Scoring | TC-011 to TC-012 | Complete Guide | ✅ 2 tests |
| LLM Reasoning | TC-013 to TC-014 | Complete Guide | ✅ 2 tests |
| Deployment Strategy | TC-015 to TC-019 | Complete Guide | ✅ 5 tests |
| Edge Cases | TC-020 to TC-026 | Complete Guide | ✅ 7 tests |
| Integration | TC-027 to TC-030 | Complete Guide | ✅ 4 tests |
| Multi-Language | TC-031 to TC-035 | Complete Guide | ✅ 5 tests |
| Performance | TC-036 to TC-038 | Complete Guide | ✅ 3 tests |
| All 22 Architectures | TC-039 to TC-055 | Complete Guide | ✅ 17 tests |
| **Postman Collection Tests** | 23 executable tests | Postman Collection | ✅ 100% ready |

**Total Test Cases**: 60+ (55 in guide + 23 in Postman)

---

## 🚀 Getting Started

### 5-Minute Quick Test

```bash
# 1. Ensure API is running
npm start

# 2. Download a project first
curl -X POST http://localhost:3000/api/projects/download \
  -H "Content-Type: application/json" \
  -d '{"githubUrl":"https://github.com/example/repo"}'

# 3. Detect architecture
curl -X POST http://localhost:3000/api/analysis/architecture/<projectId>

# 4. View results
curl -X GET http://localhost:3000/api/analysis/architecture/<projectId>
```

### 30-Minute Full Test Suite

1. **Import Postman Collection**:
   - Copy JSON from [ARCHITECTURE_AGENT_POSTMAN_COLLECTION.md](#postman-collection-json)
   - Postman → Import → Paste Raw
   - Set `{{projectId}}` variable

2. **Run All Tests**:
   - Click "Run" on collection
   - Watch all 23 tests execute
   - Review results

3. **Review Coverage**:
   - Check each test folder for specific feature areas
   - Verify all 22 architecture types are referenced

### 2-Hour Deep Dive

1. Read [ARCHITECTURE_DECISION_AGENT_COMPLETE_GUIDE.md](#overview) (45 min)
2. Run test scenarios from [TEST_EXECUTION_SCENARIOS.md](#-test-scenario-1-microservices-project-detection) (45 min)
3. Execute Postman collection (15 min)
4. Analyze results and document findings (15 min)

---

## 📖 Documentation Structure

### File 1: Complete Guide
```
1. Overview
2. System Architecture
3. Complete API Endpoints (1-7)
4. Input/Output Specifications
5. Exhaustive Test Cases (TC-001-055)
6. Postman Collection
7. Implementation Details
8. Quick Test Guide
```

### File 2: Postman Collection
```
1. Import Instructions
2. Postman Collection JSON (copy-paste ready)
3. How to Use
4. Expected Test Results
5. Troubleshooting
6. Quick Reference
```

### File 3: Test Execution Examples
```
1. Prerequisites & Setup
2. 7 Real Test Scenarios with curl commands
3. Performance Testing
4. Workflow Integration Test
5. Test Result Summary Template
6. Debugging & Troubleshooting
7. Success Criteria
```

---

## 🔍 Key Implementation Files

**Source Code References**:

| File | Purpose |
|------|---------|
| `apps/api/src/services/architecture-detector.service.ts` | Main detection engine |
| `apps/api/src/routes/analysis.routes.ts` | API endpoints |
| `apps/api/src/services/workflow-orchestrator.service.ts` | Workflow integration |
| `apps/api/src/agents/orchestrator/build-agent-langgraph.ts` | Build agent using detection |
| `docs/agents/architecture-decision-agent.md` | High-level docs |

---

## ✅ Verification Checklist

Before considering testing complete, verify:

- [ ] **All 7 endpoints** return correct responses
- [ ] **All 22 architectures** have deployment strategies
- [ ] **Architecture detection** achieves >80% accuracy
- [ ] **Response times** < 3 seconds (small projects)
- [ ] **Neo4j persistence** working (GET returns saved reports)
- [ ] **LLM reasoning** provided (or graceful fallback)
- [ ] **Error handling** returns proper HTTP status codes (404, 500)
- [ ] **Workflow integration** includes architecture analysis
- [ ] **Concurrent requests** succeed without race conditions
- [ ] **Multi-language** support verified (TypeScript, Python, Java, Go, etc.)
- [ ] **Post-deployment** workflow uses detected architecture strategy
- [ ] **Code graph** analysis enhances detection accuracy
- [ ] **All 23 Postman tests** pass
- [ ] **All test scenarios** from file 3 execute successfully
- [ ] **Performance targets met** (detection completed in acceptable time)

---

## 💡 Common Questions

**Q: Which file should I start with?**
A: Start with "ARCHITECTURE_DECISION_AGENT_COMPLETE_GUIDE.md" for the full picture.

**Q: How do I test this without Postman?**
A: Use the curl commands from "TEST_EXECUTION_SCENARIOS.md" or PowerShell.

**Q: How many test cases are there?**
A: 60+ total: 55 in the complete guide + 23 Postman tests.

**Q: Can I test this in CI/CD?**
A: Yes! Import the Postman collection into CI/CD tools like GitHub Actions, Jenkins, etc.

**Q: What if LLM API is not available?**
A: The system has a graceful fallback - it will use detector signal labels as reasoning.

**Q: How does it integrate with my workflows?**
A: It's automatically invoked as the "Analyze" step in `POST /workflow/execute` calls.

---

## 📞 Support & Troubleshooting

### Common Issues

1. **404 Project Not Found**
   - Solution: Ensure project is downloaded first via `/projects/download`

2. **Neo4j Connection Error**
   - Solution: Verify Neo4j service is running and accessible

3. **LLM Timeout**
   - Solution: Check OpenRouter API key and network connectivity

4. **Empty Graph**
   - Solution: Run `/analysis/scan/:projectId` before detection

### Debug Commands

```bash
# Check Neo4j
curl http://localhost:7474/db/neo4j/transaction

# Check LLM
curl -H "Authorization: Bearer $OPENROUTER_API_KEY" https://openrouter.ai/api/v1/models

# Check project path
curl http://localhost:3000/api/graph/full -H "Content-Type: application/json"
```

---

## 📈 Success Metrics

Target performance for full test suite:

| Metric | Target | Actual |
|--------|--------|--------|
| Small project detection | < 2s | --- |
| Large project detection | < 10s | --- |
| Cache retrieval | < 1s | --- |
| Concurrent requests (5) | All pass | --- |
| Postman test pass rate | 100% | --- |
| Test scenarios pass rate | 100% | --- |
| Architecture detection accuracy | > 80% | --- |

---

## 🎓 Learning Path

**For Beginners**:
1. Read "30-Second Summary" above
2. Execute "5-Minute Quick Test"
3. Follow "Test Scenario 1: Microservices" from file 3

**For Intermediate Users**:
1. Review "Complete Guide" sections 1-2
2. Study "API Endpoints Summary" table
3. Run Postman collection (all tests)
4. Review one detailed test scenario

**For Advanced Users**:
1. Read full "Complete Guide"
2. Study implementation details
3. Review source code files
4. Run performance tests
5. Integrate with CI/CD

---

## 🔐 Security Considerations

- **API Keys**: Store OPENROUTER_API_KEY in secrets management
- **Neo4j Auth**: Use strong credentials and enable authentication
- **Project Paths**: Validate all file paths to prevent directory traversal
- **LLM Prompts**: Sanitize user inputs before sending to LLM
- **Response Data**: Ensure sensitive data is not exposed in reports

---

## 📝 Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2026-04-12 | Initial complete documentation with 60+ test cases |

---

## 📞 Contact & Support

For issues or questions:
1. Check "Troubleshooting" section in "TEST_EXECUTION_SCENARIOS.md"
2. Review source code comments
3. Check Neo4j/LLM connectivity
4. Verify all prerequisites are installed

---

## 🎯 Next Steps

1. **📖 Read**: Start with ARCHITECTURE_DECISION_AGENT_COMPLETE_GUIDE.md
2. **🧪 Test**: Import and run Postman collection
3. **🚀 Execute**: Follow test scenarios with curl commands
4. **✅ Verify**: Check all items in verification checklist
5. **📊 Document**: Record results using test summary template
6. **🚢 Deploy**: Integrate with production if all tests pass

---

**Status**: ✅ Ready for Comprehensive Testing

**Last Updated**: April 12, 2026

**Documentation Version**: 1.0 Complete

---

For detailed information on any section, refer to the specific documentation file listed in the "Quick Navigation" section above.
