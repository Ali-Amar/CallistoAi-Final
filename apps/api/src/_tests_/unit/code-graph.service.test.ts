import fs from 'fs';
import os from 'os';
import path from 'path';

const executeQueryMock = jest.fn();

jest.mock('../../services/neo4j.service', () => ({
  neo4jService: {
    executeQuery: (...args: unknown[]) => executeQueryMock(...args),
  },
}));

jest.mock('../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

import { codeGraphService } from '../../services/code-graph.service';

function createTempProject(structure: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'callisto-code-graph-'));

  for (const [relativePath, content] of Object.entries(structure)) {
    const fullPath = path.join(root, relativePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
  }

  return root;
}

describe('codeGraphService', () => {
  let tempDirs: string[] = [];

  beforeEach(() => {
    executeQueryMock.mockResolvedValue([]);
    tempDirs = [];
  });

  afterEach(() => {
    for (const tempDir of tempDirs) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
    tempDirs = [];
    jest.clearAllMocks();
  });

  it('detects language profile and frameworks from project metadata', () => {
    const projectDir = createTempProject({
      'package.json': JSON.stringify({
        dependencies: {
          express: '^4.18.2',
          react: '^18.2.0',
        },
        engines: {
          node: '>=20',
        },
      }),
      'src/index.ts': 'export const value = 1;',
      'src/App.tsx': 'export const App = () => null;',
    });
    tempDirs.push(projectDir);

    const profile = codeGraphService.detectLanguages(projectDir);

    expect(profile.primary).toBe('typescript');
    expect(profile.packageManager).toBe('npm');
    expect(Array.isArray(profile.frameworks)).toBe(true);
    expect(profile.frameworks.length).toBeGreaterThan(0);
    expect(profile.runtimeVersion).toContain('Node.js');
    expect(profile.all.some((entry) => entry.language === 'typescript')).toBe(true);
  });

  it('builds a graph with edges and cycle detection', async () => {
    const projectDir = createTempProject({
      'package.json': JSON.stringify({ dependencies: {} }),
      'src/a.ts': "import { b } from './b.ts';\nexport const a = () => b;",
      'src/b.ts': "import { a } from './a.ts';\nexport const b = () => a;",
    });
    tempDirs.push(projectDir);

    const graph = await codeGraphService.scanProject('project-1', projectDir);

    expect(graph.totalFiles).toBe(2);
    expect(graph.edges).toHaveLength(2);
    expect(graph.cycles).toHaveLength(1);
    expect(graph.cycles[0]!.map((entry) => entry.replace(/\\/g, '/'))).toEqual(
      expect.arrayContaining(['src/a.ts', 'src/b.ts'])
    );
    expect(graph.buildOrder).toEqual([]);
  });

  it('sorts a dependency chain in topological order', () => {
    const nodes = [
      { id: 'a', projectId: 'p', filePath: '/a.ts', relativePath: 'src/a.ts', language: 'typescript' as const, lineCount: 3, imports: [] },
      { id: 'b', projectId: 'p', filePath: '/b.ts', relativePath: 'src/b.ts', language: 'typescript' as const, lineCount: 3, imports: [] },
      { id: 'c', projectId: 'p', filePath: '/c.ts', relativePath: 'src/c.ts', language: 'typescript' as const, lineCount: 3, imports: [] },
    ];
    const edges = [
      { sourceId: 'a', targetId: 'b', importPath: './b.ts', isExternal: false },
      { sourceId: 'b', targetId: 'c', importPath: './c.ts', isExternal: false },
    ];

    expect(codeGraphService.topologicalSort(nodes, edges)).toEqual(['src/a.ts', 'src/b.ts', 'src/c.ts']);
  });

  it('parses persisted graph records from Neo4j', async () => {
    executeQueryMock
      .mockResolvedValueOnce([
        {
          id: 'node-1',
          relativePath: 'src/index.ts',
          filePath: '/tmp/index.ts',
          language: 'typescript',
          lineCount: 10,
          imports: '["./helper.ts"]',
        },
      ])
      .mockResolvedValueOnce([
        {
          sourceId: 'node-1',
          targetId: 'node-2',
          importPath: './helper.ts',
          isExternal: false,
        },
      ])
      .mockResolvedValueOnce([
        {
          cgs: {
            properties: {
              languageProfile: JSON.stringify({ primary: 'typescript', all: [], packageManager: 'npm', frameworks: ['Express'], runtimeVersion: 'Node.js 20' }),
              buildOrder: JSON.stringify(['src/index.ts']),
              cycles: JSON.stringify([['src/index.ts', 'src/helper.ts']]),
              scannedAt: '2026-04-29T00:00:00.000Z',
            },
          },
        },
      ]);

    const graph = await codeGraphService.getCodeGraph('project-1');

    expect(graph).not.toBeNull();
    expect(graph?.nodes).toHaveLength(1);
    expect(graph?.edges).toHaveLength(1);
    expect(graph?.languageProfile.frameworks).toEqual(['Express']);
    expect(graph?.buildOrder).toEqual(['src/index.ts']);
    expect(graph?.cycles).toEqual([['src/index.ts', 'src/helper.ts']]);
  });

  it('produces a readable LLM summary', () => {
    const summary = codeGraphService.summarizeForLLM({
      projectId: 'project-1',
      nodes: [
        { id: 'a', projectId: 'p', filePath: '/a.ts', relativePath: 'src/a.ts', language: 'typescript', lineCount: 10, imports: ['./b.ts'] },
        { id: 'b', projectId: 'p', filePath: '/b.ts', relativePath: 'src/b.ts', language: 'typescript', lineCount: 8, imports: [] },
      ],
      edges: [
        { sourceId: 'a', targetId: 'b', importPath: './b.ts', isExternal: false },
      ],
      languageProfile: {
        primary: 'typescript',
        all: [{ language: 'typescript', fileCount: 2, percentage: 100 }],
        packageManager: 'npm',
        frameworks: ['Express'],
        runtimeVersion: 'Node.js 20',
      },
      totalFiles: 2,
      buildOrder: ['src/a.ts', 'src/b.ts'],
      cycles: [['src/a.ts', 'src/b.ts']],
      scannedAt: '2026-04-29T00:00:00.000Z',
    });

    expect(summary).toContain('Project ID: project-1');
    expect(summary).toContain('Circular Dependencies Detected: 1');
    expect(summary).toContain('Suggested Build Order');
  });
});