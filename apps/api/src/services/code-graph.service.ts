import fs from 'fs';
import path from 'path';
import { neo4jService } from './neo4j.service.js';
import { logger } from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

export type DetectedLanguage =
  | 'typescript' | 'javascript' | 'python' | 'java' | 'go'
  | 'rust' | 'csharp' | 'php' | 'ruby' | 'swift' | 'kotlin'
  | 'cpp' | 'c' | 'unknown';

export interface LanguageProfile {
  primary: DetectedLanguage;
  all: Array<{ language: DetectedLanguage; fileCount: number; percentage: number }>;
  packageManager: string | null;
  frameworks: string[];
  runtimeVersion: string | null;
}

export interface CodeFileNode {
  id: string;
  projectId: string;
  filePath: string;
  relativePath: string;
  language: DetectedLanguage;
  lineCount: number;
  imports: string[];
}

export interface CodeEdge {
  sourceId: string;
  targetId: string;
  importPath: string;
  isExternal: boolean;
}

export interface CodeGraph {
  projectId: string;
  nodes: CodeFileNode[];
  edges: CodeEdge[];
  languageProfile: LanguageProfile;
  totalFiles: number;
  buildOrder: string[];
  cycles: string[][];
  scannedAt: string;
}

const IGNORE_DIRS = new Set([
  'node_modules', '.git', '.svn', 'dist', 'build', '__pycache__',
  '.venv', 'venv', 'env', 'target', 'vendor', '.gradle', '.idea',
  '.vscode', 'coverage', '.nyc_output', 'out', 'bin', 'obj',
  '.next', '.nuxt', 'downloaded-projects',
]);

const LANGUAGE_EXTENSIONS: Record<string, DetectedLanguage> = {
  '.ts': 'typescript', '.tsx': 'typescript',
  '.js': 'javascript', '.jsx': 'javascript', '.mjs': 'javascript', '.cjs': 'javascript',
  '.py': 'python',
  '.java': 'java',
  '.go': 'go',
  '.rs': 'rust',
  '.cs': 'csharp',
  '.php': 'php',
  '.rb': 'ruby',
  '.swift': 'swift',
  '.kt': 'kotlin', '.kts': 'kotlin',
  '.cpp': 'cpp', '.cc': 'cpp', '.cxx': 'cpp',
  '.c': 'c', '.h': 'c',
};

const IMPORT_PATTERNS: Record<string, RegExp[]> = {
  typescript: [
    /^\s*import\s+.*?\s+from\s+['"]([^'"]+)['"]/gm,
    /^\s*import\s*\(\s*['"]([^'"]+)['"]\s*\)/gm,
    /^\s*(?:const|let|var)\s+.*?=\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)/gm,
  ],
  javascript: [
    /^\s*import\s+.*?\s+from\s+['"]([^'"]+)['"]/gm,
    /^\s*import\s*\(\s*['"]([^'"]+)['"]\s*\)/gm,
    /^\s*(?:const|let|var)\s+.*?=\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)/gm,
  ],
  python: [
    /^\s*import\s+([\w.]+)/gm,
    /^\s*from\s+([\w.]+)\s+import/gm,
  ],
  java: [
    /^\s*import\s+([\w.]+);/gm,
  ],
  go: [
    /"([\w./]+)"/gm,
  ],
  rust: [
    /^\s*use\s+([\w:]+)/gm,
    /^\s*extern\s+crate\s+(\w+)/gm,
  ],
  csharp: [
    /^\s*using\s+([\w.]+);/gm,
  ],
  php: [
    /^\s*(?:require|include)(?:_once)?\s*\(?['"]([^'"]+)['"]\)?/gm,
    /^\s*use\s+([\w\\]+)/gm,
  ],
  ruby: [
    /^\s*require(?:_relative)?\s+['"]([^'"]+)['"]/gm,
  ],
  kotlin: [
    /^\s*import\s+([\w.]+)/gm,
  ],
};

const PACKAGE_MANAGER_FILES: Array<{ file: string; manager: string; language: DetectedLanguage }> = [
  { file: 'package.json', manager: 'npm', language: 'typescript' },
  { file: 'requirements.txt', manager: 'pip', language: 'python' },
  { file: 'pyproject.toml', manager: 'poetry', language: 'python' },
  { file: 'Pipfile', manager: 'pipenv', language: 'python' },
  { file: 'pom.xml', manager: 'maven', language: 'java' },
  { file: 'build.gradle', manager: 'gradle', language: 'java' },
  { file: 'go.mod', manager: 'go modules', language: 'go' },
  { file: 'Cargo.toml', manager: 'cargo', language: 'rust' },
  { file: 'composer.json', manager: 'composer', language: 'php' },
  { file: 'Gemfile', manager: 'bundler', language: 'ruby' },
  { file: 'Package.swift', manager: 'swift pm', language: 'swift' },
  { file: '*.csproj', manager: 'dotnet', language: 'csharp' },
];

class CodeGraphService {
  private bfsWalkDirectory(rootPath: string, maxFiles = 2000): string[] {
    const files: string[] = [];
    const queue: string[] = [rootPath];

    while (queue.length > 0 && files.length < maxFiles) {
      const current = queue.shift()!;
      let entries: fs.Dirent[];
      try {
        entries = fs.readdirSync(current, { withFileTypes: true });
      } catch {
        continue;
      }

      for (const entry of entries) {
        if (IGNORE_DIRS.has(entry.name)) continue;
        const fullPath = path.join(current, entry.name);

        if (entry.isDirectory()) {
          queue.push(fullPath);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (LANGUAGE_EXTENSIONS[ext]) {
            files.push(fullPath);
          }
        }
      }
    }

    return files;
  }

  private detectLanguageFromPath(filePath: string): DetectedLanguage {
    const ext = path.extname(filePath).toLowerCase();
    return LANGUAGE_EXTENSIONS[ext] || 'unknown';
  }

  private parseImports(content: string, language: DetectedLanguage): string[] {
    const patterns = IMPORT_PATTERNS[language];
    if (!patterns) return [];

    const imports = new Set<string>();
    for (const pattern of patterns) {
      const regex = new RegExp(pattern.source, pattern.flags);
      let match: RegExpExecArray | null;
      while ((match = regex.exec(content)) !== null) {
        const importPath = match[1];
        if (importPath) imports.add(importPath);
      }
    }
    return [...imports];
  }

  private countLines(content: string): number {
    return content.split('\n').length;
  }

  detectLanguages(projectPath: string): LanguageProfile {
    const extCounts: Map<DetectedLanguage, number> = new Map();
    const files = this.bfsWalkDirectory(projectPath, 5000);

    for (const file of files) {
      const lang = this.detectLanguageFromPath(file);
      if (lang !== 'unknown') {
        extCounts.set(lang, (extCounts.get(lang) || 0) + 1);
      }
    }

    let packageManager: string | null = null;
    let primaryFromManager: DetectedLanguage | null = null;
    let runtimeVersion: string | null = null;
    const frameworks: string[] = [];

    for (const pm of PACKAGE_MANAGER_FILES) {
      const pmPath = path.join(projectPath, pm.file);
      if (fs.existsSync(pmPath)) {
        packageManager = pm.manager;
        primaryFromManager = pm.language;

        if (pm.file === 'package.json') {
          try {
            const pkg = JSON.parse(fs.readFileSync(pmPath, 'utf-8'));
            const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
            if (allDeps['react']) frameworks.push('React');
            if (allDeps['vue']) frameworks.push('Vue');
            if (allDeps['@angular/core']) frameworks.push('Angular');
            if (allDeps['next']) frameworks.push('Next.js');
            if (allDeps['nuxt']) frameworks.push('Nuxt');
            if (allDeps['express']) frameworks.push('Express');
            if (allDeps['fastify']) frameworks.push('Fastify');
            if (allDeps['nestjs'] || allDeps['@nestjs/core']) frameworks.push('NestJS');
            if (pkg.engines?.node) runtimeVersion = `Node.js ${pkg.engines.node}`;
          } catch {}
        }

        if (pm.file === 'requirements.txt') {
          try {
            const reqs = fs.readFileSync(pmPath, 'utf-8');
            if (reqs.includes('django')) frameworks.push('Django');
            if (reqs.includes('flask')) frameworks.push('Flask');
            if (reqs.includes('fastapi')) frameworks.push('FastAPI');
            if (reqs.includes('torch') || reqs.includes('tensorflow')) frameworks.push('ML/AI');
            if (reqs.includes('langchain')) frameworks.push('LangChain');
          } catch {}
        }

        if (pm.file === 'pom.xml') {
          try {
            const pom = fs.readFileSync(pmPath, 'utf-8');
            if (pom.includes('spring-boot')) frameworks.push('Spring Boot');
            if (pom.includes('spring-web')) frameworks.push('Spring MVC');
          } catch {}
        }

        break;
      }
    }

    const totalFiles = [...extCounts.values()].reduce((a, b) => a + b, 0);
    const all = [...extCounts.entries()]
      .map(([language, fileCount]) => ({
        language,
        fileCount,
        percentage: totalFiles > 0 ? Math.round((fileCount / totalFiles) * 100) : 0,
      }))
      .sort((a, b) => b.fileCount - a.fileCount);

    const primary = primaryFromManager || (all[0]?.language ?? 'unknown');

    return { primary, all, packageManager, frameworks, runtimeVersion };
  }

  async scanProject(projectId: string, localPath: string): Promise<CodeGraph> {
    logger.info('Starting code graph scan', { projectId, localPath });

    if (!fs.existsSync(localPath)) {
      throw new Error(`Project path not found: ${localPath}`);
    }

    const languageProfile = this.detectLanguages(localPath);
    const files = this.bfsWalkDirectory(localPath);

    const nodeMap: Map<string, CodeFileNode> = new Map();
    const filePathToId: Map<string, string> = new Map();

    for (const filePath of files) {
      const language = this.detectLanguageFromPath(filePath);
      const relativePath = path.relative(localPath, filePath);
      let content = '';
      try {
        content = fs.readFileSync(filePath, 'utf-8');
      } catch {
        continue;
      }

      const imports = this.parseImports(content, language);
      const lineCount = this.countLines(content);
      const id = uuidv4();

      const node: CodeFileNode = { id, projectId, filePath, relativePath, language, lineCount, imports };
      nodeMap.set(relativePath, node);
      filePathToId.set(relativePath, id);
    }

    const edges: CodeEdge[] = [];
    const adjacencyList: Map<string, Set<string>> = new Map();

    for (const [, node] of nodeMap) {
      adjacencyList.set(node.id, new Set());
      for (const imp of node.imports) {
        const isExternal = !imp.startsWith('.') && !imp.startsWith('/');
        if (!isExternal) {
          const resolved = this.resolveRelativeImport(node.relativePath, imp);
          const targetNode = nodeMap.get(resolved);
          if (targetNode) {
            edges.push({ sourceId: node.id, targetId: targetNode.id, importPath: imp, isExternal: false });
            adjacencyList.get(node.id)?.add(targetNode.id);
          }
        }
      }
    }

    const nodes = [...nodeMap.values()];
    await this.persistCodeGraphToNeo4j(projectId, nodes, edges);

    const buildOrder = this.topologicalSort([...nodeMap.values()], edges);
    const cycles = this.detectCycles([...nodeMap.values()], edges);

    const graph: CodeGraph = {
      projectId,
      nodes,
      edges,
      languageProfile,
      totalFiles: nodes.length,
      buildOrder,
      cycles,
      scannedAt: new Date().toISOString(),
    };

    await this.persistCodeGraphSummaryToNeo4j(projectId, graph);

    logger.info('Code graph scan complete', { projectId, fileCount: nodes.length, edgeCount: edges.length });
    return graph;
  }

  private resolveRelativeImport(fromRelative: string, importPath: string): string {
    const dir = path.dirname(fromRelative);
    const resolved = path.normalize(path.join(dir, importPath));
    const candidates = [
      resolved,
      `${resolved}.ts`,
      `${resolved}.tsx`,
      `${resolved}.js`,
      `${resolved}.jsx`,
      `${resolved}/index.ts`,
      `${resolved}/index.js`,
      `${resolved}.py`,
    ];
    return candidates[0] || resolved;
  }

  topologicalSort(nodes: CodeFileNode[], edges: CodeEdge[]): string[] {
    const inDegree: Map<string, number> = new Map();
    const idToFile: Map<string, string> = new Map();
    const adjacency: Map<string, string[]> = new Map();

    for (const node of nodes) {
      inDegree.set(node.id, 0);
      idToFile.set(node.id, node.relativePath);
      adjacency.set(node.id, []);
    }

    for (const edge of edges) {
      if (!edge.isExternal) {
        adjacency.get(edge.sourceId)?.push(edge.targetId);
        inDegree.set(edge.targetId, (inDegree.get(edge.targetId) || 0) + 1);
      }
    }

    const queue: string[] = [];
    for (const [id, degree] of inDegree) {
      if (degree === 0) queue.push(id);
    }

    const result: string[] = [];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      result.push(idToFile.get(curr) || curr);
      for (const neighbor of (adjacency.get(curr) || [])) {
        const newDegree = (inDegree.get(neighbor) || 0) - 1;
        inDegree.set(neighbor, newDegree);
        if (newDegree === 0) queue.push(neighbor);
      }
    }

    return result;
  }

  detectCycles(nodes: CodeFileNode[], edges: CodeEdge[]): string[][] {
    const WHITE = 0, GRAY = 1, BLACK = 2;
    const color: Map<string, number> = new Map();
    const parent: Map<string, string | null> = new Map();
    const adjacency: Map<string, string[]> = new Map();
    const idToFile: Map<string, string> = new Map();
    const cycles: string[][] = [];

    for (const node of nodes) {
      color.set(node.id, WHITE);
      parent.set(node.id, null);
      adjacency.set(node.id, []);
      idToFile.set(node.id, node.relativePath);
    }

    for (const edge of edges) {
      if (!edge.isExternal) {
        adjacency.get(edge.sourceId)?.push(edge.targetId);
      }
    }

    const dfs = (u: string): void => {
      color.set(u, GRAY);
      for (const v of (adjacency.get(u) || [])) {
        if (color.get(v) === WHITE) {
          parent.set(v, u);
          dfs(v);
        } else if (color.get(v) === GRAY) {
          const cycle: string[] = [];
          let curr: string | null | undefined = u;
          while (curr && curr !== v) {
            cycle.push(idToFile.get(curr) || curr);
            curr = parent.get(curr);
          }
          cycle.push(idToFile.get(v) || v);
          cycle.reverse();
          cycles.push(cycle);
        }
      }
      color.set(u, BLACK);
    };

    for (const node of nodes) {
      if (color.get(node.id) === WHITE) dfs(node.id);
    }

    return cycles;
  }

  async getCodeGraph(projectId: string): Promise<CodeGraph | null> {
    try {
      const nodeRecords = await neo4jService.executeQuery<any>(
        `MATCH (cf:CodeFile {projectId: $projectId})
         RETURN cf.id as id, cf.relativePath as relativePath, cf.filePath as filePath,
                cf.language as language, cf.lineCount as lineCount, cf.imports as imports`,
        { projectId }
      );

      const edgeRecords = await neo4jService.executeQuery<any>(
        `MATCH (src:CodeFile {projectId: $projectId})-[r:IMPORTS]->(tgt:CodeFile {projectId: $projectId})
         RETURN src.id as sourceId, tgt.id as targetId, r.importPath as importPath, r.isExternal as isExternal`,
        { projectId }
      );

      const summaryRecords = await neo4jService.executeQuery<any>(
        `MATCH (cgs:CodeGraphSummary {projectId: $projectId}) RETURN cgs LIMIT 1`,
        { projectId }
      );

      if (nodeRecords.length === 0) return null;

      const nodes: CodeFileNode[] = nodeRecords.map((r: any) => ({
        id: r.id,
        projectId,
        filePath: r.filePath,
        relativePath: r.relativePath,
        language: r.language as DetectedLanguage,
        lineCount: typeof r.lineCount === 'object' ? r.lineCount.low ?? r.lineCount : Number(r.lineCount),
        imports: JSON.parse(r.imports || '[]'),
      }));

      const edges: CodeEdge[] = edgeRecords.map((r: any) => ({
        sourceId: r.sourceId,
        targetId: r.targetId,
        importPath: r.importPath,
        isExternal: r.isExternal,
      }));

      const summary = summaryRecords[0]?.cgs?.properties;
      const languageProfile: LanguageProfile = summary?.languageProfile
        ? JSON.parse(summary.languageProfile)
        : { primary: 'unknown', all: [], packageManager: null, frameworks: [], runtimeVersion: null };

      return {
        projectId,
        nodes,
        edges,
        languageProfile,
        totalFiles: nodes.length,
        buildOrder: summary?.buildOrder ? JSON.parse(summary.buildOrder) : [],
        cycles: summary?.cycles ? JSON.parse(summary.cycles) : [],
        scannedAt: summary?.scannedAt || new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Failed to get code graph from Neo4j', { projectId, error });
      return null;
    }
  }

  summarizeForLLM(graph: CodeGraph): string {
    const lines: string[] = [];
    lines.push(`Project ID: ${graph.projectId}`);
    lines.push(`Primary Language: ${graph.languageProfile.primary}`);
    lines.push(`Package Manager: ${graph.languageProfile.packageManager || 'none detected'}`);
    lines.push(`Frameworks: ${graph.languageProfile.frameworks.join(', ') || 'none'}`);
    lines.push(`Total Files: ${graph.totalFiles}`);
    lines.push(`Total Import Relationships: ${graph.edges.length}`);

    if (graph.languageProfile.all.length > 1) {
      lines.push('Language Breakdown:');
      for (const l of graph.languageProfile.all.slice(0, 5)) {
        lines.push(`  ${l.language}: ${l.fileCount} files (${l.percentage}%)`);
      }
    }

    if (graph.cycles.length > 0) {
      lines.push(`Circular Dependencies Detected: ${graph.cycles.length}`);
      for (const cycle of graph.cycles.slice(0, 3)) {
        lines.push(`  Cycle: ${cycle.join(' → ')}`);
      }
    }

    const topFiles = graph.nodes
      .sort((a, b) => b.imports.length - a.imports.length)
      .slice(0, 5);

    if (topFiles.length > 0) {
      lines.push('Most Connected Files (by import count):');
      for (const f of topFiles) {
        lines.push(`  ${f.relativePath} (${f.imports.length} imports, ${f.lineCount} lines)`);
      }
    }

    if (graph.buildOrder.length > 0) {
      lines.push('Suggested Build Order (first 5 files):');
      for (const f of graph.buildOrder.slice(0, 5)) {
        lines.push(`  ${f}`);
      }
    }

    return lines.join('\n');
  }

  private async persistCodeGraphToNeo4j(projectId: string, nodes: CodeFileNode[], edges: CodeEdge[]): Promise<void> {
    try {
      await neo4jService.executeQuery(
        `MATCH (cf:CodeFile {projectId: $projectId}) DETACH DELETE cf`,
        { projectId }
      );

      for (const node of nodes) {
        await neo4jService.executeQuery(
          `MERGE (cf:CodeFile {id: $id})
           ON CREATE SET cf.createdAt = datetime()
           SET cf.projectId = $projectId,
               cf.filePath = $filePath,
               cf.relativePath = $relativePath,
               cf.language = $language,
               cf.lineCount = $lineCount,
               cf.imports = $imports,
               cf.updatedAt = datetime()
           WITH cf
           MERGE (proj:DownloadedProject {id: $projectId})
           MERGE (cf)-[:BELONGS_TO_PROJECT]->(proj)`,
          {
            id: node.id,
            projectId,
            filePath: node.filePath,
            relativePath: node.relativePath,
            language: node.language,
            lineCount: node.lineCount,
            imports: JSON.stringify(node.imports),
          }
        );
      }

      for (const edge of edges) {
        try {
          await neo4jService.executeQuery(
            `MATCH (src:CodeFile {id: $sourceId}), (tgt:CodeFile {id: $targetId})
             MERGE (src)-[r:IMPORTS {importPath: $importPath}]->(tgt)
             SET r.isExternal = $isExternal, r.updatedAt = datetime()`,
            { sourceId: edge.sourceId, targetId: edge.targetId, importPath: edge.importPath, isExternal: edge.isExternal }
          );
        } catch {
          // skip failed edges
        }
      }

      logger.info('Code graph persisted to Neo4j', { projectId, nodes: nodes.length, edges: edges.length });
    } catch (error) {
      logger.error('Failed to persist code graph', { projectId, error });
    }
  }

  private async persistCodeGraphSummaryToNeo4j(projectId: string, graph: CodeGraph): Promise<void> {
    try {
      await neo4jService.executeQuery(
        `MERGE (cgs:CodeGraphSummary {projectId: $projectId})
         ON CREATE SET cgs.createdAt = datetime()
         SET cgs.primaryLanguage = $primaryLanguage,
             cgs.packageManager = $packageManager,
             cgs.frameworks = $frameworks,
             cgs.totalFiles = $totalFiles,
             cgs.totalEdges = $totalEdges,
             cgs.hasCycles = $hasCycles,
             cgs.languageProfile = $languageProfile,
             cgs.buildOrder = $buildOrder,
             cgs.cycles = $cycles,
             cgs.scannedAt = $scannedAt,
             cgs.updatedAt = datetime()
         WITH cgs
         MERGE (proj:DownloadedProject {id: $projectId})
         MERGE (cgs)-[:SUMMARIZES]->(proj)`,
        {
          projectId,
          primaryLanguage: graph.languageProfile.primary,
          packageManager: graph.languageProfile.packageManager || '',
          frameworks: JSON.stringify(graph.languageProfile.frameworks),
          totalFiles: graph.totalFiles,
          totalEdges: graph.edges.length,
          hasCycles: graph.cycles.length > 0,
          languageProfile: JSON.stringify(graph.languageProfile),
          buildOrder: JSON.stringify(graph.buildOrder.slice(0, 50)),
          cycles: JSON.stringify(graph.cycles.slice(0, 10)),
          scannedAt: graph.scannedAt,
        }
      );
    } catch (error) {
      logger.warn('Failed to persist code graph summary', { error });
    }
  }
}

export const codeGraphService = new CodeGraphService();
