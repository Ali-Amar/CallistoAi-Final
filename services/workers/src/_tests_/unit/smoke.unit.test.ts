jest.mock('kafkajs', () => ({ Kafka: jest.fn() }));
jest.mock('../../jenkins/JenkinsClient', () => ({ JenkinsClient: jest.fn() }));
jest.mock('../../kafka/KafkaPublisher', () => ({ KafkaPublisher: jest.fn() }));
jest.mock('../../audit/AuditLogger', () => ({ AuditLogger: jest.fn() }));
jest.mock('../../cache/CacheClient', () => ({ CacheClient: jest.fn() }));

describe('workers smoke', () => {
  it('loads the primary worker classes and MCP bridge modules', async () => {
    const [{ BuildWorker }, { JenkinsClient }, { IntegrationWorker }, { DeployWorkerSimple }, mcpBridge] = await Promise.all([
      import('../../worker/BuildWorker'),
      import('../../jenkins/JenkinsClient'),
      import('../../worker/IntegrationWorker'),
      import('../../worker/DeployWorkerSimple'),
      import('../../mcp/mcp-worker-integration'),
    ]);

    expect(typeof BuildWorker).toBe('function');
    expect(typeof JenkinsClient).toBe('function');
    expect(typeof IntegrationWorker).toBe('function');
    expect(typeof DeployWorkerSimple).toBe('function');
    expect(typeof mcpBridge.makeBuildDecision).toBe('function');
  });
});

