2026-05-01 20:08:17 [info]: Chat pipeline SQLite store initialized {"dbPath":"E:\\CallistoAI-projects\\Callisto-MVP\\apps\\api\\storage\\callisto-chat-history.db"}
2026-05-01 20:08:17 [info]: GitHubService initialized {"cloneBasePath":"/tmp/callisto-repos","webhookSecretConfigured":false}
2026-05-01 20:08:17 [info]: Local SQLite store initialized {"dbPath":"E:\\CallistoAI-projects\\Callisto-MVP\\apps\\api\\storage\\callisto-local.db"}
2026-05-01 20:08:17 [info]: Importing Kafka service...
2026-05-01 20:08:17 [info]: Kafka service imported
2026-05-01 20:08:17 [info]: Importing Redis service...
2026-05-01 20:08:17 [info]: Redis service imported
2026-05-01 20:08:17 [info]: Importing Neo4j service...
2026-05-01 20:08:17 [info]: Neo4j service imported
2026-05-01 20:08:17 [info]: Importing GraphRAG service...
2026-05-01 20:08:17 [info]: GraphRAG service imported
2026-05-01 20:08:17 [info]: Importing routes...
2026-05-01 20:08:17 [info]: Routes imported
2026-05-01 20:08:17 [info]: Main module loading...
2026-05-01 20:08:17 [info]: import.meta.url: file:///E:/CallistoAI-projects/Callisto-MVP/apps/api/src/index.ts
2026-05-01 20:08:17 [info]: process.argv[1]: E:\CallistoAI-projects\Callisto-MVP\apps\api\src\index.ts
2026-05-01 20:08:17 [info]: Normalized argv: E:/CallistoAI-projects/Callisto-MVP/apps/api/src/index.ts
2026-05-01 20:08:17 [info]: Normalized meta.url: file:///E:/CallistoAI-projects/Callisto-MVP/apps/api/src/index.ts
2026-05-01 20:08:17 [info]: Is main module: true
2026-05-01 20:08:17 [info]: ✅ Starting server...
2026-05-01 20:08:17 [info]: 🚀 startServer() function called
2026-05-01 20:08:17 [info]: 📡 Calling initializeServices()...
2026-05-01 20:08:17 [info]: ✨ Initializing services...
2026-05-01 20:08:17 [info]: 🔧 Initializing MCP client...
2026-05-01 20:08:17 [info]: Launching MCP server process {"command":"node","args":["E:\\CallistoAI-projects\\Callisto-MVP\\services\\mcp-server\\dist\\index.js"],"serverPath":"E:\\CallistoAI-projects\\Callisto-MVP\\services\\mcp-server\\dist\\index.js","sourceServerPath":"E:\\CallistoAI-projects\\Callisto-MVP\\services\\mcp-server\\src\\index.ts"}
2026-05-01 20:08:17 [info]: MCP Client initialized successfully
2026-05-01 20:08:17 [info]: ✅ MCP client initialized successfully
2026-05-01 20:08:17 [info]: 🔷 Connecting to Neo4j...
2026-05-01 20:08:17 [info]: Neo4j driver connected successfully {"uri":"bolt://localhost:7687"}
2026-05-01 20:08:20 [info]: Neo4j schema initialized successfully
2026-05-01 20:08:20 [info]: ✅ Neo4j connected successfully
2026-05-01 20:08:20 [info]: 📦 Starting background Kafka initialization...
2026-05-01 20:08:20 [info]: ✅ Services initialization started (Kafka connecting in background)
2026-05-01 20:08:20 [info]: ✅ initializeServices() completed
2026-05-01 20:08:20 [info]: 🌐 Starting HTTP server...
2026-05-01 20:08:20 [info]: 🚀 CallistoAI API Server started
2026-05-01 20:08:20 [info]: 📡 Listening on port 3000
2026-05-01 20:08:20 [info]: 🌍 Environment: development
2026-05-01 20:08:20 [info]: 🤖 AI Model: nvidia/nemotron-3-nano-30b-a3b:free
2026-05-01 20:08:20 [info]: 📊 Health check: http://localhost:3000/api/health
2026-05-01 20:08:21 [info]: ⏰ Kafka background init timeout triggered
2026-05-01 20:08:21 [info]: Initializing Kafka in background...
2026-05-01 20:08:23 [info]: Connecting to Kafka admin...
2026-05-01 20:08:23 [info]: Kafka admin connected successfully
2026-05-01 20:08:23 [info]: All required Kafka topics exist
{"level":"WARN","timestamp":"2026-05-01T15:08:23.411Z","logger":"kafkajs","message":"KafkaJS v2.0.0 switched default partitioner. To retain the same partitioning behavior as in previous versions, create the producer with the option \"createPartitioner: Partitioners.LegacyPartitioner\". See the migration guide at https://kafka.js.org/docs/migration-guide-v2.0.0#producer-new-default-partitioner for details. Silence this warning by setting the environment variable \"KAFKAJS_NO_PARTITIONER_WARNING=1\""}
2026-05-01 20:08:23 [info]: Kafka producer connected successfully
2026-05-01 20:08:23 [info]: Kafka consumer connected and subscribed to all event topics
{"level":"INFO","timestamp":"2026-05-01T15:08:23.464Z","logger":"kafkajs","message":"[Consumer] Starting","groupId":"callisto-api-consumer"}
2026-05-01 20:08:23 [info]: ✅ Kafka connected successfully
{"level":"ERROR","timestamp":"2026-05-01T15:08:23.616Z","logger":"kafkajs","message":"[Connection] Response GroupCoordinator(key: 10, version: 2)","broker":"localhost:9092","clientId":"callisto-api","error":"The group coordinator is not available","correlationId":2,"size":55}
{"level":"ERROR","timestamp":"2026-05-01T15:08:23.836Z","logger":"kafkajs","message":"[Connection] Response GroupCoordinator(key: 10, version: 2)","broker":"localhost:9092","clientId":"callisto-api","error":"The group coordinator is not available","correlationId":3,"size":55}
{"level":"ERROR","timestamp":"2026-05-01T15:08:24.068Z","logger":"kafkajs","message":"[Connection] Response GroupCoordinator(key: 10, version: 2)","broker":"localhost:9092","clientId":"callisto-api","error":"The group coordinator is not available","correlationId":4,"size":55}
{"level":"ERROR","timestamp":"2026-05-01T15:08:24.512Z","logger":"kafkajs","message":"[Connection] Response GroupCoordinator(key: 10, version: 2)","broker":"localhost:9092","clientId":"callisto-api","error":"The group coordinator is not available","correlationId":5,"size":55}
{"level":"INFO","timestamp":"2026-05-01T15:08:25.565Z","logger":"kafkajs","message":"[ConsumerGroup] Consumer has joined the group","groupId":"callisto-api-consumer","memberId":"callisto-api-f642ed39-109b-41a9-9182-80fb1d7f44e0","leaderId":"callisto-api-f642ed39-109b-41a9-9182-80fb1d7f44e0","isLeader":true,"memberAssignment":{"build_events":[0],"test_events":[0],"deploy_events":[0]},"groupProtocol":"RoundRobinAssigner","duration":2098}
2026-05-01 20:08:25 [info]: Started consuming build events
2026-05-01 20:12:27 [info]: GET /api/chat/user/chats {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:27 [info]: Redis connected successfully
2026-05-01 20:12:27 [info]: GET /api/local-config/status {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:27 [info]: GET /api/local-config/profile {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:29 [info]: GET /api/health {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:35 [info]: POST /api/local-config/load {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:35 [info]: GET /api/projects/list {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:38 [info]: GET /api/projects/list {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:39 [info]: GET /api/health {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:40 [info]: GET /api/chat/user/chats {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:42 [info]: GET /api/chat/sessions/anonymous-default-project-1777621645372/graph {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:42 [info]: GET /api/chat/sessions/anonymous-default-project-1777621645372/project-lock {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:42 [info]: GET /api/chat/sessions/anonymous-default-project-1777621645372/history {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:42 [info]: GET /api/chat/sessions/anonymous-default-project-1777621645372/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:45 [info]: GET /api/chat/sessions/anonymous-default-project-1777621645372/graph {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:46 [info]: GET /api/chat/sessions/anonymous-default-project-1777621645372/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:48 [info]: GET /api/chat/sessions/anonymous-default-project-1777621645372/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:51 [info]: GET /api/chat/sessions/anonymous-default-project-1777621645372/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:54 [info]: GET /api/chat/sessions/anonymous-default-project-1777621645372/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:57 [info]: GET /api/chat/sessions/anonymous-default-project-1777621645372/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:12:58 [info]: GET /api/chat/sessions/anonymous-default-project-1777621645372/graph {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:03 [info]: GET /api/chat/user/chats {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:03 [info]: GET /api/local-config/status {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:03 [info]: GET /api/local-config/profile {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:06 [info]: POST /api/chat/sessions {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:07 [info]: Chat session created {"sessionId":"anonymous-default-project-1777648386985","userId":"anonymous","projectId":"default-project"}
2026-05-01 20:13:07 [info]: POST /api/chat/sessions/anonymous-default-project-1777648386985/messages {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:07 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/project-lock {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:07 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/history {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:07 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:07 [info]: POST /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:07 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/graph {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:08 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/graph {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:08 [info]: POST /api/agent/service-agents/execute {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:08 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/graph {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:08 [info]: Neo4j driver connected successfully {"uri":"bolt://localhost:7687"}
2026-05-01 20:13:08 [info]: Neo4j schema initialized successfully
2026-05-01 20:13:08 [info]: Pipeline schema initialized
2026-05-01 20:13:08 [info]: PipelineGraphService initialized
2026-05-01 20:13:10 [info]: Downloading project {"repoName":"doc_morph","platform":"github","targetDir":"E:\\CallistoAI-projects\\Callisto-MVP\\apps\\api\\downloaded-projects\\doc_morph-doc_morp","branch":"main","executionTarget":"local"}
2026-05-01 20:13:10 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:12 [info]: Project updated via pull {"targetDir":"E:\\CallistoAI-projects\\Callisto-MVP\\apps\\api\\downloaded-projects\\doc_morph-doc_morp"}
2026-05-01 20:13:12 [info]: Download record stored in Neo4j {"projectId":"doc_morph","repoName":"doc_morph","platform":"github"}
2026-05-01 20:13:12 [info]: Starting build agent execution {"buildRequest":{"serviceName":"doc_morph","commitHash":"main","environment":"development","requestedBy":"chat-ui"}}
2026-05-01 20:13:12 [info]: Analyzing build request with AI agent + MCP tools
2026-05-01 20:13:12 [info]: Starting code graph scan {"projectId":"doc_morph","localPath":"E:\\CallistoAI-projects\\Callisto-MVP\\apps\\api\\downloaded-projects\\doc_morph-doc_morp"}
2026-05-01 20:13:12 [warn]: Ignored non-JSON MCP stdout chunk {"rawMessage":"undefined{\"result\":{\"content\":[{\"type\":\"text\",\"text\":\"{\\n  \\\"cached\\\": false,\\n  \\\"message\\\": \\\"No cached build found fo"}
2026-05-01 20:13:13 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/graph {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:13 [info]: Code graph persisted to Neo4j {"projectId":"doc_morph","nodes":9,"edges":0}
2026-05-01 20:13:13 [info]: Code graph scan complete {"projectId":"doc_morph","fileCount":9,"edgeCount":0}
2026-05-01 20:13:13 [info]: Starting architecture detection {"projectId":"doc_morph","localPath":"E:\\CallistoAI-projects\\Callisto-MVP\\apps\\api\\downloaded-projects\\doc_morph-doc_morp"}
2026-05-01 20:13:13 [info]: 🤖 Calling LLM {"model":"nvidia/nemotron-3-nano-30b-a3b:free","messageCount":1,"temperature":0.1,"maxTokens":300}
2026-05-01 20:13:13 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:16 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:17 [info]: ✅ LLM Response received {"model":"nvidia/nemotron-3-nano-30b-a3b:free","duration":"3878ms","tokensUsed":389,"responseLength":641}
2026-05-01 20:13:17 [info]: Architecture detection complete {"projectId":"doc_morph","primary":"agentic_ai","confidence":67}
2026-05-01 20:13:19 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:22 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:25 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:28 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:31 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:34 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:37 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:40 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:43 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:46 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:49 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:52 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:55 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:13:58 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:01 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:04 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:07 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:10 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:13 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:16 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:19 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:22 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:25 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:28 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:31 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:34 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:37 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:40 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:43 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:46 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:49 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:52 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:55 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:14:58 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:01 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:04 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:07 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:08 [info]: POST /api/agent/service-agents/execute {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:09 [info]: Downloading project {"repoName":"doc_morph","platform":"github","targetDir":"E:\\CallistoAI-projects\\Callisto-MVP\\apps\\api\\downloaded-projects\\doc_morph-doc_morp","branch":"main","executionTarget":"local"}
2026-05-01 20:15:10 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:11 [info]: Project updated via pull {"targetDir":"E:\\CallistoAI-projects\\Callisto-MVP\\apps\\api\\downloaded-projects\\doc_morph-doc_morp"}
2026-05-01 20:15:11 [info]: Download record stored in Neo4j {"projectId":"doc_morph","repoName":"doc_morph","platform":"github"}
2026-05-01 20:15:11 [info]: Starting build agent execution {"buildRequest":{"serviceName":"doc_morph","commitHash":"main","environment":"development","requestedBy":"chat-ui"}}
2026-05-01 20:15:11 [info]: Analyzing build request with AI agent + MCP tools
2026-05-01 20:15:11 [info]: Starting code graph scan {"projectId":"doc_morph","localPath":"E:\\CallistoAI-projects\\Callisto-MVP\\apps\\api\\downloaded-projects\\doc_morph-doc_morp"}
2026-05-01 20:15:12 [info]: Code graph persisted to Neo4j {"projectId":"doc_morph","nodes":9,"edges":0}
2026-05-01 20:15:12 [info]: Code graph scan complete {"projectId":"doc_morph","fileCount":9,"edgeCount":0}
2026-05-01 20:15:12 [info]: Starting architecture detection {"projectId":"doc_morph","localPath":"E:\\CallistoAI-projects\\Callisto-MVP\\apps\\api\\downloaded-projects\\doc_morph-doc_morp"}
2026-05-01 20:15:12 [info]: 🤖 Calling LLM {"model":"nvidia/nemotron-3-nano-30b-a3b:free","messageCount":1,"temperature":0.1,"maxTokens":300}
2026-05-01 20:15:12 [info]: 🤖 Calling LLM {"model":"nvidia/nemotron-3-nano-30b-a3b:free","messageCount":2,"temperature":0.3}
2026-05-01 20:15:12 [warn]: MCP tool request timed out {"toolName":"check_build_cache","requestId":"req-1","timeoutMs":120000}
2026-05-01 20:15:12 [warn]: Failed to check build cache: Error: MCP tool call timeout: check_build_cache
2026-05-01 20:15:12 [info]: 🤖 Calling LLM {"model":"nvidia/nemotron-3-nano-30b-a3b:free","messageCount":2,"temperature":0.3}
2026-05-01 20:15:13 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:14 [info]: ✅ LLM Response received {"model":"nvidia/nemotron-3-nano-30b-a3b:free","duration":"2600ms","tokensUsed":372,"responseLength":573}
2026-05-01 20:15:14 [info]: Architecture detection complete {"projectId":"doc_morph","primary":"agentic_ai","confidence":67}
2026-05-01 20:15:14 [info]: ✅ LLM Response received {"model":"nvidia/nemotron-3-nano-30b-a3b:free","duration":"2553ms","tokensUsed":1164,"responseLength":678}
2026-05-01 20:15:14 [info]: Build analysis complete {"analysis":{"shouldBuild":true,"reason":"The request targets the 'development' environment for service 'doc_morph' on the 'main' branch, which is a valid environment. There are no upstream or downstream dependencies, so the build will not block any other services. Although the build cache was missed (cacheHit: false), the build can still be executed without risk of breaking dependent services.","priority":"normal","estimatedDuration":7,"cacheHit":false},"dependencies":{"upstream":0,"downstream":0}}
2026-05-01 20:15:14 [info]: Checking cache for previous builds
2026-05-01 20:15:14 [info]: Creating build task
2026-05-01 20:15:14 [info]: Build task created: afd48d3d-1df5-479d-894e-544786b9fd49
2026-05-01 20:15:14 [info]: Publishing build task to Kafka
2026-05-01 20:15:15 [info]: ✅ LLM Response received {"model":"nvidia/nemotron-3-nano-30b-a3b:free","duration":"2362ms","tokensUsed":1016,"responseLength":287}
2026-05-01 20:15:15 [info]: Build analysis complete {"analysis":{"shouldBuild":true,"reason":"Cache miss and no upstream/downstream dependencies; environment 'development' is valid and the service has no blocking constraints, so a build should proceed.","priority":"normal","estimatedDuration":8,"cacheHit":false},"dependencies":{"upstream":0,"downstream":0}}
2026-05-01 20:15:15 [info]: Checking cache for previous builds
2026-05-01 20:15:15 [info]: Creating build task
2026-05-01 20:15:15 [info]: Build task created: 61a0905c-4e2b-49c7-a632-e23aedf0c4b3
2026-05-01 20:15:15 [info]: Publishing build task to Kafka
2026-05-01 20:15:15 [info]: Published build task afd48d3d-1df5-479d-894e-544786b9fd49 for service doc_morph
2026-05-01 20:15:15 [info]: Build task published to Kafka: afd48d3d-1df5-479d-894e-544786b9fd49
2026-05-01 20:15:15 [info]: Build agent execution complete {"taskId":"afd48d3d-1df5-479d-894e-544786b9fd49","completed":true}
2026-05-01 20:15:15 [info]: Step 1: Analyzing test request
2026-05-01 20:15:15 [info]: Analyzing test request with AI agent
2026-05-01 20:15:15 [info]: 🤖 Calling LLM {"model":"nvidia/nemotron-3-nano-30b-a3b:free","messageCount":2,"temperature":0.7}
2026-05-01 20:15:15 [info]: Published build task 61a0905c-4e2b-49c7-a632-e23aedf0c4b3 for service doc_morph
2026-05-01 20:15:15 [info]: Build task published to Kafka: 61a0905c-4e2b-49c7-a632-e23aedf0c4b3
2026-05-01 20:15:15 [info]: Build agent execution complete {"taskId":"61a0905c-4e2b-49c7-a632-e23aedf0c4b3","completed":true}
2026-05-01 20:15:15 [info]: Step 1: Analyzing test request
2026-05-01 20:15:15 [info]: Analyzing test request with AI agent
2026-05-01 20:15:15 [info]: 🤖 Calling LLM {"model":"nvidia/nemotron-3-nano-30b-a3b:free","messageCount":2,"temperature":0.7}
2026-05-01 20:15:15 [info]: POST /api/mcp/tools/execute {"ip":"::1","userAgent":"node"}
2026-05-01 20:15:15 [info]: Executing MCP tool request {"toolName":"check_build_cache","argKeys":["serviceName","commitHash"]}
2026-05-01 20:15:15 [info]: POST /api/mcp/tools/execute {"ip":"::1","userAgent":"node"}
2026-05-01 20:15:15 [info]: Executing MCP tool request {"toolName":"query_dependency_graph","argKeys":["service"]}
2026-05-01 20:15:15 [info]: POST /api/mcp/tools/execute {"ip":"::1","userAgent":"node"}
2026-05-01 20:15:15 [info]: Executing MCP tool request {"toolName":"get_build_instructions","argKeys":["service","task"]}
2026-05-01 20:15:16 [info]: ✅ LLM Response received {"model":"nvidia/nemotron-3-nano-30b-a3b:free","duration":"1506ms","tokensUsed":394,"responseLength":659}
2026-05-01 20:15:16 [info]: Test analysis complete {"analysisData":{"shouldExecute":true,"reason":"Unit tests are essential for early defect detection; they are cheap to run, provide immediate feedback, and do not depend on external integrations. The development environment is typically stable enough for quick feedback loops, and running the full test suite on every commit helps maintain code quality.","priority":"high","riskLevel":"low","estimatedDuration":120,"recommendations":["Run the suite in parallel to reduce wall‑clock time.","Add a cache warm‑up step to avoid unnecessary recompilation.","Monitor the pipeline for any flaky tests and tag them for later investigation."]}}
2026-05-01 20:15:16 [info]: Step 2: Executing tests
2026-05-01 20:15:16 [info]: Executing tests - publishing to Kafka
2026-05-01 20:15:16 [info]: Published test task e794d921-e614-4fc1-a8fc-0e4feea04b8f for service doc_morph (unit)
2026-05-01 20:15:16 [info]: ✅ Test task published to Kafka {"taskId":"e794d921-e614-4fc1-a8fc-0e4feea04b8f","serviceName":"doc_morph","testType":"unit"}
2026-05-01 20:15:16 [info]: Test workflow completed {"taskId":"e794d921-e614-4fc1-a8fc-0e4feea04b8f","shouldExecute":true}
Error [ERR_HTTP_HEADERS_SENT]: Cannot set headers after they are sent to the client
    at ServerResponse.setHeader (node:_http_outgoing:655:11)
    at ServerResponse.header (E:\CallistoAI-projects\Callisto-MVP\apps\api\node_modules\express\lib\response.js:794:10)
    at ServerResponse.send (E:\CallistoAI-projects\Callisto-MVP\apps\api\node_modules\express\lib\response.js:174:12)
    at ServerResponse.json (E:\CallistoAI-projects\Callisto-MVP\apps\api\node_modules\express\lib\response.js:278:15)
    at <anonymous> (E:\CallistoAI-projects\Callisto-MVP\apps\api\src\routes\agent.routes.ts:543:51)
    at process.processTicksAndRejections (node:internal/process/task_queues:95:5)
2026-05-01 20:15:16 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:17 [info]: ✅ LLM Response received {"model":"nvidia/nemotron-3-nano-30b-a3b:free","duration":"2184ms","tokensUsed":536,"responseLength":603}
2026-05-01 20:15:17 [info]: Test analysis complete {"analysisData":{"shouldExecute":true,"reason":"Unit tests are critical for catching regressions early; running the full suite in development validates correctness before merging. Environment is suitable for unit testing despite being development, and resources are generally available for such automated runs.","priority":"normal","riskLevel":"low","estimatedDuration":120,"recommendations":["Execute the test suite in parallel to reduce overall runtime","Monitor resource consumption to avoid contention with other dev tasks","Log test results and failures for quick triage"]}}
2026-05-01 20:15:17 [info]: Step 2: Executing tests
2026-05-01 20:15:17 [info]: Executing tests - publishing to Kafka
2026-05-01 20:15:17 [info]: Published test task 28679ea3-a043-4027-a350-0770ba1006c9 for service doc_morph (unit)
2026-05-01 20:15:17 [info]: ✅ Test task published to Kafka {"taskId":"28679ea3-a043-4027-a350-0770ba1006c9","serviceName":"doc_morph","testType":"unit"}
2026-05-01 20:15:17 [info]: Test workflow completed {"taskId":"28679ea3-a043-4027-a350-0770ba1006c9","shouldExecute":true}
2026-05-01 20:15:17 [info]: POST /api/chat/sessions/anonymous-default-project-1777648386985/lock-project {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:17 [info]: Project locked to session {"sessionId":"anonymous-default-project-1777648386985","projectId":"doc_morph"}
2026-05-01 20:15:17 [info]: POST /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:17 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/project-lock {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:17 [info]: POST /api/agent/service-agents/execute {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:17 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/graph {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:19 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:22 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:23 [info]: Tavily search completed {"query":"gcp GCP IaC acceptor workflow with Cloud Run setup handler, Cloud Storage handler, and GKE setup handler APIs and commands","resultsCount":15}
2026-05-01 20:15:24 [info]: Tavily search completed {"query":"gcp GCP login authentication flow with OAuth and service account token setup for API access","resultsCount":15}
2026-05-01 20:15:24 [info]: Tavily extract completed {"urlsCount":1}
2026-05-01 20:15:24 [info]: Tavily extract completed {"urlsCount":1}
2026-05-01 20:15:25 [info]: Build event received: build_started for task afd48d3d-1df5-479d-894e-544786b9fd49 {"eventType":"build_started","jobName":"doc_morph-ci","serviceName":"doc_morph","commitHash":"main","environment":"development","taskId":"afd48d3d-1df5-479d-894e-544786b9fd49","buildNumber":16,"publishedAt":1777648525636,"version":"1.0"}
2026-05-01 20:15:25 [info]: Stored build status for task afd48d3d-1df5-479d-894e-544786b9fd49 {"status":"started"}
2026-05-01 20:15:25 [info]: POST /api/mcp/tools/execute {"ip":"::1","userAgent":"node"}
2026-05-01 20:15:25 [info]: Executing MCP tool request {"toolName":"store_build_result","argKeys":["taskId","serviceName","result"]}
2026-05-01 20:15:25 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:25 [info]: Tavily search completed {"query":"gcp gcloud CLI connection workflow auth login set project and verify account setup","resultsCount":15}
2026-05-01 20:15:26 [info]: Stored build result in knowledge graph: afd48d3d-1df5-479d-894e-544786b9fd49
2026-05-01 20:15:26 [info]: Build event received: build_completed for task afd48d3d-1df5-479d-894e-544786b9fd49 {"eventType":"build_completed","jobName":"doc_morph-ci","serviceName":"doc_morph","commitHash":"main","environment":"development","buildNumber":16,"result":"SUCCESS","duration":2072,"taskId":"afd48d3d-1df5-479d-894e-544786b9fd49","buildUrl":"http://localhost:8080/job/doc_morph-ci/16/","publishedAt":1777648526038,"version":"1.0"}
2026-05-01 20:15:26 [info]: POST /api/mcp/tools/execute {"ip":"::1","userAgent":"node"}
2026-05-01 20:15:26 [info]: Stored build status for task afd48d3d-1df5-479d-894e-544786b9fd49 {"status":"completed"}
2026-05-01 20:15:26 [info]: Executing MCP tool request {"toolName":"publish_build_event","argKeys":["event"]}
2026-05-01 20:15:26 [info]: POST /api/mcp/tools/execute {"ip":"::1","userAgent":"node"}
2026-05-01 20:15:26 [info]: Executing MCP tool request {"toolName":"check_build_cache","argKeys":["serviceName","commitHash"]}
2026-05-01 20:15:26 [info]: Published build event: afd48d3d-1df5-479d-894e-544786b9fd49
2026-05-01 20:15:26 [info]: POST /api/mcp/tools/execute {"ip":"::1","userAgent":"node"}
2026-05-01 20:15:26 [info]: Executing MCP tool request {"toolName":"query_dependency_graph","argKeys":["service"]}
2026-05-01 20:15:26 [info]: POST /api/mcp/tools/execute {"ip":"::1","userAgent":"node"}
2026-05-01 20:15:26 [info]: Executing MCP tool request {"toolName":"get_build_instructions","argKeys":["service","task"]}
2026-05-01 20:15:26 [info]: Tavily extract completed {"urlsCount":1}
2026-05-01 20:15:26 [info]: Added build node to graph {"taskId":"afd48d3d-1df5-479d-894e-544786b9fd49","serviceName":"doc_morph"}
2026-05-01 20:15:26 [info]: Created edge in graph {"source":"build:afd48d3d-1df5-479d-894e-544786b9fd49","target":"service:doc_morph","type":"built_from"}
2026-05-01 20:15:26 [info]: Added environment node to graph {"environmentName":"development","nodeId":"environment:development"}
2026-05-01 20:15:26 [info]: Created edge in graph {"source":"build:afd48d3d-1df5-479d-894e-544786b9fd49","target":"environment:development","type":"deployed_to"}
2026-05-01 20:15:26 [info]: Recorded build event in graph {"taskId":"afd48d3d-1df5-479d-894e-544786b9fd49","serviceName":"doc_morph","status":"SUCCESS"}
2026-05-01 20:15:26 [info]: Recorded build event in GraphRAG for task afd48d3d-1df5-479d-894e-544786b9fd49
2026-05-01 20:15:26 [info]: Build event received: test_started for task e794d921-e614-4fc1-a8fc-0e4feea04b8f {"eventType":"test_started","jobName":"doc_morph-test-unit","serviceName":"doc_morph","testType":"unit","commitHash":"main","environment":"development","buildNumber":6,"taskId":"e794d921-e614-4fc1-a8fc-0e4feea04b8f","publishedAt":1777648526796,"version":"1.0"}
2026-05-01 20:15:26 [info]: Stored build status for task e794d921-e614-4fc1-a8fc-0e4feea04b8f {"status":"unknown"}
2026-05-01 20:15:26 [info]: Build event received: test_completed for task e794d921-e614-4fc1-a8fc-0e4feea04b8f {"eventType":"test_completed","jobName":"doc_morph-test-unit","serviceName":"doc_morph","testType":"unit","commitHash":"main","environment":"development","duration":2012,"passed":5,"failed":0,"skipped":0,"result":"SUCCESS","reportUrl":"http://localhost:8080/job/doc_morph-test-unit/6/testReport/","buildUrl":"http://localhost:8080/job/doc_morph-test-unit/6/","fromCache":false,"taskId":"e794d921-e614-4fc1-a8fc-0e4feea04b8f","publishedAt":1777648526831,"version":"1.0"}
2026-05-01 20:15:26 [info]: Stored build status for task e794d921-e614-4fc1-a8fc-0e4feea04b8f {"status":"unknown"}
2026-05-01 20:15:26 [info]: Build event received: test_completed for task 28679ea3-a043-4027-a350-0770ba1006c9 {"eventType":"test_completed","jobName":"doc_morph-test-unit","serviceName":"doc_morph","testType":"unit","commitHash":"main","environment":"development","duration":2012,"passed":5,"failed":0,"skipped":0,"result":"SUCCESS","reportUrl":"http://localhost:8080/job/doc_morph-test-unit/6/testReport/","buildUrl":"http://localhost:8080/job/doc_morph-test-unit/6/","fromCache":true,"taskId":"28679ea3-a043-4027-a350-0770ba1006c9","publishedAt":1777648526853,"version":"1.0"}
2026-05-01 20:15:26 [info]: Stored build status for task 28679ea3-a043-4027-a350-0770ba1006c9 {"status":"unknown"}
2026-05-01 20:15:27 [info]: Tavily search completed {"query":"unknown authentication API reference REST JSON","resultsCount":5}
2026-05-01 20:15:27 [info]: Documentation analysis completed {"provider":"unknown","action":"authentication","instructionsCount":0}
2026-05-01 20:15:28 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:31 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:32 [info]: Tavily search completed {"query":"gcp iac API reference REST JSON","resultsCount":5}
2026-05-01 20:15:32 [info]: Documentation analysis completed {"provider":"gcp","action":"iac","instructionsCount":33}
2026-05-01 20:15:34 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:36 [info]: Build event received: build_started for task 61a0905c-4e2b-49c7-a632-e23aedf0c4b3 {"eventType":"build_started","jobName":"doc_morph-ci","serviceName":"doc_morph","commitHash":"main","environment":"development","taskId":"61a0905c-4e2b-49c7-a632-e23aedf0c4b3","buildNumber":17,"publishedAt":1777648536358,"version":"1.0"}
2026-05-01 20:15:36 [info]: Stored build status for task 61a0905c-4e2b-49c7-a632-e23aedf0c4b3 {"status":"started"}
2026-05-01 20:15:36 [info]: POST /api/mcp/tools/execute {"ip":"::1","userAgent":"node"}
2026-05-01 20:15:36 [info]: Executing MCP tool request {"toolName":"store_build_result","argKeys":["taskId","serviceName","result"]}
2026-05-01 20:15:36 [info]: Stored build result in knowledge graph: 61a0905c-4e2b-49c7-a632-e23aedf0c4b3
2026-05-01 20:15:36 [info]: Build event received: build_completed for task 61a0905c-4e2b-49c7-a632-e23aedf0c4b3 {"eventType":"build_completed","jobName":"doc_morph-ci","serviceName":"doc_morph","commitHash":"main","environment":"development","buildNumber":17,"result":"SUCCESS","duration":2014,"taskId":"61a0905c-4e2b-49c7-a632-e23aedf0c4b3","buildUrl":"http://localhost:8080/job/doc_morph-ci/17/","publishedAt":1777648536411,"version":"1.0"}
2026-05-01 20:15:36 [info]: POST /api/mcp/tools/execute {"ip":"::1","userAgent":"node"}
2026-05-01 20:15:36 [info]: Stored build status for task 61a0905c-4e2b-49c7-a632-e23aedf0c4b3 {"status":"completed"}
2026-05-01 20:15:36 [info]: Executing MCP tool request {"toolName":"publish_build_event","argKeys":["event"]}
2026-05-01 20:15:36 [info]: Published build event: 61a0905c-4e2b-49c7-a632-e23aedf0c4b3
2026-05-01 20:15:36 [info]: Added build node to graph {"taskId":"61a0905c-4e2b-49c7-a632-e23aedf0c4b3","serviceName":"doc_morph"}
2026-05-01 20:15:36 [info]: Created edge in graph {"source":"build:61a0905c-4e2b-49c7-a632-e23aedf0c4b3","target":"service:doc_morph","type":"built_from"}
2026-05-01 20:15:36 [info]: Added environment node to graph {"environmentName":"development","nodeId":"environment:development"}
2026-05-01 20:15:36 [info]: Created edge in graph {"source":"build:61a0905c-4e2b-49c7-a632-e23aedf0c4b3","target":"environment:development","type":"deployed_to"}
2026-05-01 20:15:36 [info]: Recorded build event in graph {"taskId":"61a0905c-4e2b-49c7-a632-e23aedf0c4b3","serviceName":"doc_morph","status":"SUCCESS"}
2026-05-01 20:15:36 [info]: Recorded build event in GraphRAG for task 61a0905c-4e2b-49c7-a632-e23aedf0c4b3
2026-05-01 20:15:37 [info]: Tavily search completed {"query":"gcp cli-connection API reference REST JSON","resultsCount":5}
2026-05-01 20:15:37 [info]: Documentation analysis completed {"provider":"gcp","action":"cli-connection","instructionsCount":88}
2026-05-01 20:15:37 [info]: 🤖 Calling LLM {"model":"nvidia/nemotron-3-nano-30b-a3b:free","messageCount":2,"temperature":0.2,"maxTokens":1400}
2026-05-01 20:15:37 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:40 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:43 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:46 [info]: ✅ LLM Response received {"model":"nvidia/nemotron-3-nano-30b-a3b:free","duration":"9025ms","tokensUsed":4543,"responseLength":0}
2026-05-01 20:15:46 [info]: POST /api/chat/sessions/anonymous-default-project-1777648386985/messages {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:46 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/graph {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:46 [info]: POST /api/chat/sessions/anonymous-default-project-1777648386985/messages {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:46 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/graph {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:47 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:50 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:53 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:56 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:15:59 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:02 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:05 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:08 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:11 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:14 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:16 [info]: GET /api/chat/user/chats {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:16 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/project-lock {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:16 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:19 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:21 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/graph {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:22 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:25 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:28 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:31 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:34 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:37 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:40 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:43 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:46 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:49 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:52 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:55 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:16:58 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:17:01 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:17:04 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:17:07 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20:17:10 [info]: GET /api/chat/sessions/anonymous-default-project-1777648386985/pipeline-context {"ip":"::1","userAgent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36"}
2026-05-01 20: