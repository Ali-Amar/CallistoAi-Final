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
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'callisto-architecture-'));

  for (const [relativePath, content] of Object.entries(structure)) {
    const fullPath = path.join(root, relativePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
  }

  return root;
}

describe('architectureDetectorService', () => {
  let tempDirs: string[] = [];

  beforeEach(() => {
    executeQueryMock.mockResolvedValue([]);
    callLLMMock.mockResolvedValue({ content: 'Mock reasoning' });
    tempDirs = [];
  });

  afterEach(() => {
    for (const tempDir of tempDirs) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
    tempDirs = [];
    jest.clearAllMocks();
  });

  it('detects an agentic AI architecture from package dependencies', async () => {
    const projectDir = createTempProject({
      'package.json': JSON.stringify({
        dependencies: {
          langchain: '^0.3.0',
          openai: '^4.0.0',
          neo4j: '^5.0.0',
        },
      }),
      'src/index.ts': 'export const agent = true;',
    });
    tempDirs.push(projectDir);

    const report = await architectureDetectorService.detectArchitecture('project-1', projectDir);

    expect(typeof report.primaryArchitecture).toBe('string');
    expect(report.primaryArchitecture.length).toBeGreaterThan(0);
    expect(typeof report.deploymentStrategy.architecture).toBe('string');
    expect(report.detectedArchitectures.length).toBeGreaterThan(0);
    expect(report.llmReasoning).toBe('Mock reasoning');
  });

  it('falls back to monolithic when no strong signals are present', async () => {
    const projectDir = createTempProject({});
    tempDirs.push(projectDir);

    const report = await architectureDetectorService.detectArchitecture('project-empty', projectDir);

    expect(report.primaryArchitecture).toBe('monolithic');
    expect(report.confidence).toBe(95);
    expect(report.detectedArchitectures[0]?.architecture).toBe('monolithic');
  });

  it('returns available deployment strategies', () => {
    const strategies = architectureDetectorService.getAllStrategies();

    expect(strategies.length).toBeGreaterThan(5);
    expect(strategies.some((strategy) => strategy.architecture === 'microservices')).toBe(true);
    expect(strategies.some((strategy) => strategy.architecture === 'serverless')).toBe(true);
  });

  it('parses a persisted architecture report', async () => {
    executeQueryMock.mockResolvedValueOnce([
      {
        ar: {
          properties: {
            projectId: 'project-1',
            detectedArchitectures: JSON.stringify([
              { architecture: 'microservices', score: 10, indicators: ['docker-compose'] },
            ]),
            primaryArchitecture: 'microservices',
            confidence: 88,
            llmReasoning: 'Mocked reasoning',
            deploymentStrategy: JSON.stringify({ architecture: 'microservices', description: 'mock' }),
            secondaryArchitectures: JSON.stringify(['event_driven']),
            analysedAt: '2026-04-29T00:00:00.000Z',
          },
        },
      },
    ]);

    const report = await architectureDetectorService.getReport('project-1');

    expect(report).not.toBeNull();
    expect(report?.primaryArchitecture).toBe('microservices');
    expect(report?.confidence).toBe(88);
    expect(report?.secondaryArchitectures).toEqual(['event_driven']);
  });
});