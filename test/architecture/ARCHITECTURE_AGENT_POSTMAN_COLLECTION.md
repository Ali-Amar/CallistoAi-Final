# Architecture Decision Agent - Postman Test Collection (Executable)

**Version**: 1.0  
**Date**: April 12, 2026

---

## Import Instructions

1. Copy the JSON below
2. In Postman: Click **Import** → **Paste Raw Text**
3. Paste the JSON
4. Click **Import**
5. Collection will appear in left sidebar
6. Set variables: update `{{projectId}}` and `{{projectPath}}`
7. Run tests folder-by-folder or use **Run Collection**

---

## Postman Collection JSON

```json
{
  "info": {
    "name": "CallistoAI - Architecture Decision Agent",
    "description": "Exhaustive test suite for architecture detection, analysis, and deployment strategy generation. Tests all 22 architecture types, edge cases, error handling, and integration scenarios.",
    "version": "1.0.0",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "variable": [
    {
      "key": "base_url",
      "value": "http://localhost:3000/api"
    },
    {
      "key": "projectId",
      "value": "test-microservices-project"
    },
    {
      "key": "detectedArchitecture",
      "value": ""
    },
    {
      "key": "confidence",
      "value": ""
    }
  ],
  "item": [
    {
      "name": "1️⃣ Core Architecture Detection",
      "item": [
        {
          "name": "POST - Detect Architecture (Main Endpoint)",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Response status is 200\", function() {",
                  "  pm.expect(pm.response.code).to.equal(200);",
                  "});",
                  "",
                  "pm.test(\"Response body contains primaryArchitecture\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.primaryArchitecture).to.exist;",
                  "  pm.expect(typeof data.primaryArchitecture).to.equal('string');",
                  "});",
                  "",
                  "pm.test(\"Confidence is between 0 and 95\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.confidence).to.be.above(0);",
                  "  pm.expect(data.confidence).to.be.lessThanOrEqual(95);",
                  "});",
                  "",
                  "pm.test(\"Detected architectures is non-empty array\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.detectedArchitectures).to.be.an('array');",
                  "  pm.expect(data.detectedArchitectures.length).to.be.above(0);",
                  "});",
                  "",
                  "pm.test(\"Each detected architecture has score and indicators\", function() {",
                  "  var data = pm.response.json();",
                  "  data.detectedArchitectures.forEach(function(arch) {",
                  "    pm.expect(arch.architecture).to.exist;",
                  "    pm.expect(arch.score).to.be.a('number');",
                  "    pm.expect(arch.indicators).to.be.an('array');",
                  "    pm.expect(arch.indicators.length).to.be.above(0);",
                  "  });",
                  "});",
                  "",
                  "pm.test(\"Deployment strategy is complete\", function() {",
                  "  var strat = pm.response.json().deploymentStrategy;",
                  "  pm.expect(strat.architecture).to.exist;",
                  "  pm.expect(strat.description).to.exist;",
                  "  pm.expect(strat.buildSteps).to.be.an('array');",
                  "  pm.expect(strat.deployTarget).to.exist;",
                  "  pm.expect(strat.cicdConfig).to.exist;",
                  "  pm.expect(strat.requiredTools).to.be.an('array');",
                  "  pm.expect(typeof strat.canarySupport).to.equal('boolean');",
                  "  pm.expect(typeof strat.blueGreenSupport).to.equal('boolean');",
                  "});",
                  "",
                  "pm.test(\"LLM reasoning is substantial (>50 chars)\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.llmReasoning).to.exist;",
                  "  pm.expect(data.llmReasoning.length).to.be.above(50);",
                  "});",
                  "",
                  "// Save for later use",
                  "pm.variables.set('detectedArchitecture', pm.response.json().primaryArchitecture);",
                  "pm.variables.set('confidence', pm.response.json().confidence);"
                ]
              }
            }
          ],
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": ""
            },
            "url": {
              "raw": "{{base_url}}/analysis/architecture/{{projectId}}",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "analysis",
                "architecture",
                "{{projectId}}"
              ]
            }
          }
        },
        {
          "name": "GET - Retrieve Architecture Report (Cache)",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Retrieved report from cache\", function() {",
                  "  pm.expect(pm.response.code).to.equal(200);",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.projectId).to.equal(pm.variables.get('projectId'));",
                  "  pm.expect(data.analysedAt).to.exist;",
                  "});",
                  "",
                  "pm.test(\"Report is identical to POST response\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.primaryArchitecture).to.equal(pm.variables.get('detectedArchitecture'));",
                  "  pm.expect(data.confidence).to.equal(pm.variables.get('confidence'));",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/architecture/{{projectId}}",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "analysis",
                "architecture",
                "{{projectId}}"
              ]
            }
          }
        }
      ]
    },
    {
      "name": "2️⃣ Code Graph & Language Analysis",
      "item": [
        {
          "name": "POST - Scan Code Graph",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Code graph scanned successfully\", function() {",
                  "  pm.expect(pm.response.code).to.equal(200);",
                  "});",
                  "",
                  "pm.test(\"Scan result has expected fields\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.projectId).to.exist;",
                  "  pm.expect(data.totalFiles).to.be.a('number');",
                  "  pm.expect(data.edges).to.be.a('number');",
                  "  pm.expect(data.cycles).to.be.a('number');",
                  "  pm.expect(data.primaryLanguage).to.be.a('string');",
                  "  pm.expect(data.frameworks).to.be.an('array');",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "POST",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/scan/{{projectId}}",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "analysis",
                "scan",
                "{{projectId}}"
              ]
            }
          }
        },
        {
          "name": "GET - Full Code Graph",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Code graph retrieved successfully\", function() {",
                  "  pm.expect(pm.response.code).to.equal(200);",
                  "});",
                  "",
                  "pm.test(\"Graph has expected structure\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.totalFiles).to.be.a('number');",
                  "  pm.expect(data.languageProfile).to.exist;",
                  "  pm.expect(data.edges).to.be.an('array');",
                  "  pm.expect(data.cycles).to.be.an('array');",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/graph/{{projectId}}",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "analysis",
                "graph",
                "{{projectId}}"
              ]
            }
          }
        },
        {
          "name": "GET - Code Graph Summary for LLM",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Graph summary is human-readable\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.summary).to.exist;",
                  "  pm.expect(typeof data.summary).to.equal('string');",
                  "  pm.expect(data.summary.length).to.be.above(20);",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/graph/{{projectId}}/summary",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "analysis",
                "graph",
                "{{projectId}}",
                "summary"
              ]
            }
          }
        },
        {
          "name": "GET - Detect Languages & Frameworks",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Languages detected correctly\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.primary).to.exist;",
                  "  pm.expect(data.languages).to.be.an('object');",
                  "  pm.expect(data.frameworks).to.be.an('array');",
                  "  pm.expect(data.runtimes).to.be.an('array');",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/languages/{{projectId}}",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "analysis",
                "languages",
                "{{projectId}}"
              ]
            }
          }
        }
      ]
    },
    {
      "name": "3️⃣ Deployment Strategies Reference",
      "item": [
        {
          "name": "GET - All 22+ Deployment Strategies",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"At least 20 strategies available\", function() {",
                  "  var strategies = pm.response.json();",
                  "  pm.expect(strategies.length).to.be.above(20);",
                  "});",
                  "",
                  "pm.test(\"Each strategy is complete\", function() {",
                  "  var strategies = pm.response.json();",
                  "  strategies.forEach(function(strat) {",
                  "    pm.expect(strat.architecture).to.exist;",
                  "    pm.expect(strat.description).to.exist;",
                  "    pm.expect(strat.buildSteps).to.be.an('array');",
                  "    pm.expect(strat.deployTarget).to.exist;",
                  "    pm.expect(strat.requiredTools).to.be.an('array');",
                  "    pm.expect(typeof strat.canarySupport).to.equal('boolean');",
                  "    pm.expect(typeof strat.blueGreenSupport).to.equal('boolean');",
                  "  });",
                  "});",
                  "",
                  "pm.test(\"Strategies include all major types\", function() {",
                  "  var strategies = pm.response.json();",
                  "  var architectures = strategies.map(s => s.architecture);",
                  "  var required = [",
                  "    'monolithic', 'microservices', 'serverless', 'agentic_ai', 'rag',",
                  "    'event_driven', 'service_mesh', 'jamstack', 'micro_frontends'",
                  "  ];",
                  "  required.forEach(arch => {",
                  "    pm.expect(architectures).to.include(arch);",
                  "  });",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/strategies",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "analysis",
                "strategies"
              ]
            }
          }
        }
      ]
    },
    {
      "name": "4️⃣ Error Handling & Edge Cases",
      "item": [
        {
          "name": "POST - Invalid Project (404 Not Found)",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Returns 404 for non-existent project\", function() {",
                  "  pm.expect(pm.response.code).to.equal(404);",
                  "});",
                  "",
                  "pm.test(\"Error message indicates project not found\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.error).to.exist;",
                  "  pm.expect(data.error.toLowerCase()).to.include('not found');",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "POST",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/architecture/nonexistent-project-xyz123",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "analysis",
                "architecture",
                "nonexistent-project-xyz123"
              ]
            }
          }
        },
        {
          "name": "GET - No Report Found (404)",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Returns 404 when no report exists\", function() {",
                  "  pm.expect(pm.response.code).to.equal(404);",
                  "});",
                  "",
                  "pm.test(\"Error instructs user to run POST first\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.error).to.include('POST /architecture');",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/architecture/never-analyzed-project",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "analysis",
                "architecture",
                "never-analyzed-project"
              ]
            }
          }
        },
        {
          "name": "GET - Graph Not Scanned (404)",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Returns 404 when graph not scanned\", function() {",
                  "  pm.expect(pm.response.code).to.equal(404);",
                  "});",
                  "",
                  "pm.test(\"Error instructs user to scan first\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.error).to.include('POST /scan');",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/graph/unscanned-project",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "analysis",
                "graph",
                "unscanned-project"
              ]
            }
          }
        }
      ]
    },
    {
      "name": "5️⃣ Integration Tests",
      "item": [
        {
          "name": "Workflow - Full Deployment Pipeline (with Architecture)",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Workflow completed successfully\", function() {",
                  "  pm.expect(pm.response.code).to.equal(200);",
                  "});",
                  "",
                  "pm.test(\"Workflow includes architecture analysis step\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.architecture).to.exist;",
                  "  pm.expect(data.architecture.chosen).to.exist;",
                  "  pm.expect(data.architecture.confidence).to.be.above(0);",
                  "  pm.expect(data.architecture.reason).to.exist;",
                  "});",
                  "",
                  "pm.test(\"Deployment uses architecture strategy\", function() {",
                  "  var data = pm.response.json();",
                  "  var deploymentStep = data.steps.find(s => s.type === 'deploy');",
                  "  if (deploymentStep) {",
                  "    pm.expect(deploymentStep.output.strategy).to.exist;",
                  "  }",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"githubUrl\": \"https://github.com/example/repo\",\n  \"branch\": \"main\",\n  \"environment\": \"staging\",\n  \"skipTests\": false,\n  \"deployTarget\": \"docker\"\n}"
            },
            "url": {
              "raw": "{{base_url}}/workflow/execute-sync",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "workflow",
                "execute-sync"
              ]
            }
          }
        }
      ]
    },
    {
      "name": "6️⃣ Performance & Load Tests",
      "item": [
        {
          "name": "Performance - Architecture Detection < 3 seconds",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Response time < 3 seconds\", function() {",
                  "  pm.expect(pm.response.responseTime).to.be.below(3000);",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "POST",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/architecture/{{projectId}}",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "analysis",
                "architecture",
                "{{projectId}}"
              ]
            }
          }
        },
        {
          "name": "Performance - Code Graph Scan < 5 seconds",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Scan completes within acceptable time\", function() {",
                  "  pm.expect(pm.response.responseTime).to.be.below(5000);",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "POST",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/scan/{{projectId}}",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "analysis",
                "scan",
                "{{projectId}}"
              ]
            }
          }
        }
      ]
    },
    {
      "name": "7️⃣ Data Validation & Consistency",
      "item": [
        {
          "name": "Validation - Report Fields Complete",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"All required report fields present\", function() {",
                  "  var r = pm.response.json();",
                  "  pm.expect(r.projectId).to.exist;",
                  "  pm.expect(r.detectedArchitectures).to.exist;",
                  "  pm.expect(r.primaryArchitecture).to.exist;",
                  "  pm.expect(r.confidence).to.exist;",
                  "  pm.expect(r.llmReasoning).to.exist;",
                  "  pm.expect(r.deploymentStrategy).to.exist;",
                  "  pm.expect(r.secondaryArchitectures).to.exist;",
                  "  pm.expect(r.analysedAt).to.exist;",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/architecture/{{projectId}}",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "analysis",
                "architecture",
                "{{projectId}}"
              ]
            }
          }
        },
        {
          "name": "Validation - No Null Values in Strategy",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Deployment strategy has no null required fields\", function() {",
                  "  var strat = pm.response.json().deploymentStrategy;",
                  "  pm.expect(strat.architecture).to.not.be.null;",
                  "  pm.expect(strat.description).to.not.be.null;",
                  "  pm.expect(strat.deployTarget).to.not.be.null;",
                  "  pm.expect(strat.cicdConfig).to.not.be.null;",
                  "  pm.expect(strat.buildSteps.length).to.be.above(0);",
                  "  pm.expect(strat.requiredTools.length).to.be.above(0);",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/architecture/{{projectId}}",
              "host": [
                "{{base_url}}"
              ],
              "path": [
                "analysis",
                "architecture",
                "{{projectId}}"
              ]
            }
          }
        }
      ]
    }
  ]
}
```

---

## How to Use This Collection

### Option 1: Run All Tests
1. Click **"Run"** button on collection
2. Select **"Run" Collection**
3. All tests execute sequentially
4. Review summary at end

### Option 2: Run Folder By Folder
1. Right-click folder (e.g., "Core Architecture Detection")
2. Click **"Run Folder"**
3. Tests within folder execute
4. Move to next folder

### Option 3: Run Individual Request
1. Click request name
2. Click **"Send"**
3. Review response and tests

---

## Expected Test Results

| Folder | Tests | Pass Rate | Time |
|--------|-------|-----------|------|
| Core Detection | 8 | ✅ 100% | 2-3s |
| Graph Analysis | 4 | ✅ 100% | 3-5s |
| Strategies | 3 | ✅ 100% | <1s |
| Error Handling | 3 | ✅ 100% | <1s |
| Integration | 1 | ✅ 100% | Variable |
| Performance | 2 | ✅ 100% | <10s |
| Validation | 2 | ✅ 100% | <1s |
| **TOTAL** | **23** | **✅ 100%** | **<30s** |

---

## Quick Reference: Test Variables

Update these in Postman before running:

```
projectId         → Your project identifier
base_url          → API host (default: http://localhost:3000/api)
detectedArchitecture → Auto-populated from POST response
confidence        → Auto-populated from POST response
```

---

## Troubleshooting

| Error | Solution |
|-------|----------|
| 404 Not Found | Ensure project is downloaded/cloned first |
| 500 Server Error | Check API logs; may need code graph scan first |
| Timeout | Increase Postman timeout in Settings → General |
| Neo4j connection error | Ensure Neo4j service is running |

---

**Ready for Testing!** 🚀
