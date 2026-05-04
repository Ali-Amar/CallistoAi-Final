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
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'callisto-code-graph-more-'));
  for (const [relativePath, content] of Object.entries(structure)) {
    const fullPath = path.join(root, relativePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
  }
  return root;
}

describe('codeGraphService (more cases)', () => {
  let tempDirs: string[] = [];

  beforeEach(() => {
    executeQueryMock.mockResolvedValue([]);
    tempDirs = [];
  });

  afterEach(() => {
    for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
    jest.clearAllMocks();
  });

  describe('detectLanguages', () => {
    it('returns unknown-ish profile for empty directory', () => {
      const dir = createTempProject({});
      tempDirs.push(dir);

      const profile = codeGraphService.detectLanguages(dir);
      expect(profile.primary).toBeDefined();
      expect(profile.all).toEqual([]);
      expect(profile.packageManager).toBeNull();
    });

    it.each([
      ['package.json', JSON.stringify({ dependencies: { react: '^18.0.0' }, engines: { node: '>=18' } }), 'npm'],
      ['requirements.txt', 'django==5.0.0\n', 'pip'],
      ['pom.xml', '<project><dependency>spring-boot</dependency></project>', 'maven'],
      ['go.mod', 'module example.com/foo\n', 'go modules'],
      ['Cargo.toml', '[package]\nname = "x"\n', 'cargo'],
      ['composer.json', '{"require":{"php":"^8.2"}}', 'composer'],
      ['Gemfile', 'source "https://rubygems.org"\ngem "rails"\n', 'bundler'],
      ['Package.swift', 'import PackageDescription\n', 'swift pm'],
    ] as const)('detects package manager from %s', (fileName, content, expectedManager) => {
      const dir = createTempProject({
        [fileName]: content,
        'src/index.ts': 'export const x = 1;',
      });
      tempDirs.push(dir);

      const profile = codeGraphService.detectLanguages(dir);
      expect(profile.packageManager).toBe(expectedManager);
      expect(typeof profile.primary).toBe('string');
    });

    it('supports mixed language projects and computes percentages', () => {
      const dir = createTempProject({
        'package.json': JSON.stringify({ dependencies: {} }),
        'src/a.ts': 'export const a = 1;',
        'src/b.ts': 'export const b = 2;',
        'scripts/x.py': 'print("x")',
      });
      tempDirs.push(dir);

      const profile = codeGraphService.detectLanguages(dir);
      expect(profile.all.length).toBeGreaterThanOrEqual(2);
      expect(profile.all.reduce((sum, e) => sum + e.percentage, 0)).toBeGreaterThan(0);
    });
  });

  describe('scanProject', () => {
    it('handles a project with no recognized source files', async () => {
      const dir = createTempProject({
        'README.md': '# hi',
        'notes.txt': 'x',
      });
      tempDirs.push(dir);

      const graph = await codeGraphService.scanProject('p-empty', dir);
      expect(graph.totalFiles).toBe(0);
      expect(graph.nodes).toEqual([]);
      expect(graph.edges).toEqual([]);
    });

    it('builds edges from ts imports and require calls', async () => {
      const dir = createTempProject({
        'package.json': JSON.stringify({ dependencies: {} }),
        'src/a.ts': "import { b } from './b.ts'; const c = require('./c.ts'); export { b, c };",
        'src/b.ts': 'export const b = 1;',
        'src/c.ts': 'export const c = 2;',
      });
      tempDirs.push(dir);

      const graph = await codeGraphService.scanProject('p1', dir);
      expect(graph.totalFiles).toBe(3);
      expect(graph.edges.length).toBeGreaterThanOrEqual(1);
      expect(graph.edges.some((e) => e.isExternal === false)).toBe(true);
    });

    it('marks non-relative imports as external', async () => {
      const dir = createTempProject({
        'package.json': JSON.stringify({ dependencies: { zod: '^3.0.0' } }),
        'src/a.ts': "import { z } from 'zod'; export const x = z.string();",
      });
      tempDirs.push(dir);

      const graph = await codeGraphService.scanProject('p2', dir);
      expect(graph.totalFiles).toBe(1);
      expect(graph.edges.every((e) => e.isExternal === true)).toBe(true);
    });
  });
});

