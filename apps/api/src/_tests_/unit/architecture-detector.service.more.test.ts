import fs from 'fs';
import os from 'os';
import path from 'path';

const executeQueryMock = jest.fn();
const callLLMMock = jest.fn();

jest.mock('../../services/neo4j.service', () => ({
  neo4jService: {
    executeQuery: (...args: unknown[]) => executeQueryMock(...args),
  },
}));

jest.mock('../../agents/llm/openrouter', () => ({
  callLLM: (...args: unknown[]) => callLLMMock(...args),
}));

jest.mock('../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

import { architectureDetectorService } from '../../services/architecture-detector.service';

function createTempProject(structure: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'callisto-arch-more-'));
  for (const [relativePath, content] of Object.entries(structure)) {
    const fullPath = path.join(root, relativePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
  }
  return root;
}

describe('architectureDetectorService (more cases)', () => {
  let tempDirs: string[] = [];

  beforeEach(() => {
    executeQueryMock.mockResolvedValue([]);
    callLLMMock.mockResolvedValue({ content: 'Mock reasoning' });
    tempDirs = [];
  });

  afterEach(() => {
    for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
    jest.clearAllMocks();
  });

  it('returns a consistent list of strategies', () => {
    const strategies = architectureDetectorService.getAllStrategies();
    expect(strategies.length).toBeGreaterThan(5);
    expect(new Set(strategies.map((s) => s.architecture)).size).toBeGreaterThan(3);
  });

  it.each([
    ['package.json', JSON.stringify({ dependencies: { express: '^4.0.0' } })],
    ['requirements.txt', 'fastapi==0.100.0\n'],
    ['pom.xml', '<project><dependency>spring-boot</dependency></project>'],
  ] as const)('detectArchitecture runs for %s-based projects', async (fileName, content) => {
    const dir = createTempProject({
      [fileName]: content,
      'src/index.ts': 'export const x = 1;',
    });
    tempDirs.push(dir);

    const report = await architectureDetectorService.detectArchitecture('p', dir);
    expect(typeof report.primaryArchitecture).toBe('string');
    expect(report.primaryArchitecture.length).toBeGreaterThan(0);
    expect(report.confidence).toBeGreaterThanOrEqual(0);
    expect(report.confidence).toBeLessThanOrEqual(100);
  });

  it('defaults to a safe baseline when no files are present', async () => {
    const dir = createTempProject({});
    tempDirs.push(dir);

    const report = await architectureDetectorService.detectArchitecture('p-empty', dir);
    expect(typeof report.primaryArchitecture).toBe('string');
    expect(report.confidence).toBeGreaterThanOrEqual(0);
  });

  it('parses stored reports even when optional fields are missing', async () => {
    executeQueryMock.mockResolvedValueOnce([
      {
        ar: {
          properties: {
            projectId: 'project-1',
            detectedArchitectures: JSON.stringify([{ architecture: 'monolithic', score: 1, indicators: [] }]),
            primaryArchitecture: 'monolithic',
            confidence: 50,
            llmReasoning: 'ok',
            deploymentStrategy: JSON.stringify({ architecture: 'monolithic', description: 'x' }),
            analysedAt: '2026-04-29T00:00:00.000Z',
          },
        },
      },
    ]);

    const report = await architectureDetectorService.getReport('project-1');
    expect(report).not.toBeNull();
    expect(report?.primaryArchitecture).toBe('monolithic');
    expect(Array.isArray(report?.secondaryArchitectures)).toBe(true);
  });

  it('returns null when no report exists', async () => {
    executeQueryMock.mockResolvedValueOnce([]);
    await expect(architectureDetectorService.getReport('missing')).resolves.toBeNull();
  });

  it('returns null when persisted JSON is malformed', async () => {
    executeQueryMock.mockResolvedValueOnce([
      {
        ar: {
          properties: {
            projectId: 'project-bad',
            detectedArchitectures: '{not-json',
            primaryArchitecture: 'monolithic',
            confidence: 50,
            llmReasoning: 'ok',
            deploymentStrategy: '{}',
            analysedAt: '2026-04-29T00:00:00.000Z',
          },
        },
      },
    ]);

    await expect(architectureDetectorService.getReport('project-bad')).resolves.toBeNull();
  });

  it('normalizes confidence when Neo4j returns integer objects', async () => {
    executeQueryMock.mockResolvedValueOnce([
      {
        ar: {
          properties: {
            projectId: 'project-int',
            detectedArchitectures: '[]',
            primaryArchitecture: 'monolithic',
            confidence: { low: 88, high: 0 },
            llmReasoning: 'ok',
            deploymentStrategy: '{}',
            analysedAt: '2026-04-29T00:00:00.000Z',
          },
        },
      },
    ]);

    const report = await architectureDetectorService.getReport('project-int');
    expect(report?.confidence).toBe(88);
  });

  it('does not throw when LLM call fails (fallback reasoning)', async () => {
    callLLMMock.mockRejectedValueOnce(new Error('LLM down'));
    const dir = createTempProject({ 'package.json': JSON.stringify({ dependencies: {} }) });
    tempDirs.push(dir);

    const report = await architectureDetectorService.detectArchitecture('p-llm', dir);
    expect(typeof report.llmReasoning).toBe('string');
  });
});

