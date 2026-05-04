const fetchMock = jest.fn();

jest.mock('../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

import {
  getBuildInstructions,
  makeBuildDecision,
  publishBuildEvent,
  storeBuildResult,
} from '../../mcp/mcp-worker-integration';

function mockFetchResponse(payload: unknown, ok = true, status = 200, statusText = 'OK'): void {
  fetchMock.mockResolvedValueOnce({
    ok,
    status,
    statusText,
    json: async () => ({ result: payload }),
    text: async () => (typeof payload === 'string' ? payload : JSON.stringify(payload)),
  });
}

describe('mcp-worker-integration', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    (global as any).fetch = fetchMock;
  });
  
  afterEach(() => {
    delete (global as any).fetch;
  });

  it('makes a build decision from cache and dependency lookups', async () => {
    mockFetchResponse({ isCached: false });
    mockFetchResponse({ dependencies: ['core'], dependents: ['ui'] });

    const decision = await makeBuildDecision('billing-service', 'abc123', 'staging');

    expect(decision.shouldProceed).toBe(true);
    expect(decision.dependencies.upstream).toEqual(['core']);
    expect(decision.dependencies.downstream).toEqual(['ui']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('skips the build when the cache is warm', async () => {
    mockFetchResponse({ isCached: true, lastBuildTime: 1714348800000 });
    mockFetchResponse({ dependencies: [], dependents: [] });

    const decision = await makeBuildDecision('billing-service', 'abc123', 'production');

    expect(decision.shouldProceed).toBe(false);
    expect(decision.reason).toContain('cached');
  });

  it('falls back to safe defaults when MCP calls fail', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down'));

    const decision = await makeBuildDecision('billing-service', 'abc123', 'production');

    expect(decision.shouldProceed).toBe(true);
    expect(decision.dependencies).toEqual({ upstream: [], downstream: [] });
    expect(decision.reason).toContain('proceeding');
  });

  it('stores build results with normalized defaults', async () => {
    mockFetchResponse({ stored: true });

    await storeBuildResult('task-1', 'billing-service', {
      status: 'success',
      duration: 1200,
      buildNumber: 77,
      commitHash: 'abc123',
      branch: 'main',
      environment: 'production',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const requestBody = JSON.parse((fetchMock.mock.calls[0]?.[1] as RequestInit).body as string);
    expect(requestBody.toolName).toBe('store_build_result');
    expect(requestBody.args.result.result).toBe('SUCCESS');
    expect(requestBody.args.result.buildNumber).toBe(77);
  });

  it('publishes build events through MCP', async () => {
    mockFetchResponse({ published: true });

    await publishBuildEvent({
      taskId: 'task-1',
      serviceName: 'billing-service',
      status: 'completed',
      buildNumber: 77,
      duration: 1200,
    });

    const requestBody = JSON.parse((fetchMock.mock.calls[0]?.[1] as RequestInit).body as string);
    expect(requestBody.toolName).toBe('publish_build_event');
    expect(requestBody.args.event.status).toBe('completed');
  });

  it('returns build instructions text from MCP', async () => {
    mockFetchResponse({ instructions: 'Run the test suite first' });

    await expect(getBuildInstructions('billing-service')).resolves.toBe('Run the test suite first');
  });

  it('returns a safe default instruction string when MCP is unavailable', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down'));
    await expect(getBuildInstructions('billing-service')).resolves.toEqual(expect.any(String));
  });
});