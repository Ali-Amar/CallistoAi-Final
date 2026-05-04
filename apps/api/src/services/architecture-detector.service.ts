import fs from 'fs';
import path from 'path';
import { neo4jService } from './neo4j.service.js';
import { callLLM } from '../agents/llm/openrouter.js';
import { logger } from '../utils/logger.js';
import type { CodeGraph, LanguageProfile } from './code-graph.service.js';

export type ArchitectureType =
  | 'monolithic' | 'modular_monolith' | 'layered' | 'microkernel'
  | 'microservices' | 'serverless' | 'service_mesh' | 'event_driven'
  | 'cell_based' | 'agentic_ai' | 'rag' | 'maas' | 'ai_ran'
  | 'data_mesh' | 'edge_computing' | 'lambda_kappa'
  | 'micro_frontends' | 'islands' | 'jamstack';

export interface ArchitectureSignal {
  architecture: ArchitectureType;
  score: number;
  indicators: string[];
}

export interface DeploymentStrategy {
  architecture: ArchitectureType;
  description: string;
  buildSteps: string[];
  deployTarget: string;
  dockerizationApproach: string;
  cicdConfig: string;
  requiredTools: string[];
  canarySupport: boolean;
  blueGreenSupport: boolean;
  infraAsCode: string | null;
}

export interface ArchitectureReport {
  projectId: string;
  detectedArchitectures: ArchitectureSignal[];
  primaryArchitecture: ArchitectureType;
  confidence: number;
  llmReasoning: string;
  deploymentStrategy: DeploymentStrategy;
  secondaryArchitectures: ArchitectureType[];
  analysedAt: string;
}

class MaxHeap {
  private data: ArchitectureSignal[] = [];

  insert(item: ArchitectureSignal): void {
    this.data.push(item);
    this.bubbleUp(this.data.length - 1);
  }

  extractMax(): ArchitectureSignal | undefined {
    if (this.data.length === 0) return undefined;
    const max = this.data[0]!;
    const last = this.data.pop()!;
    if (this.data.length > 0) {
      this.data[0] = last;
      this.sinkDown(0);
    }
    return max;
  }

  toSortedArray(): ArchitectureSignal[] {
    const copy = [...this.data];
    const result: ArchitectureSignal[] = [];
    const heap = new MaxHeap();
    heap.data = copy;
    while (heap.data.length > 0) {
      const item = heap.extractMax();
      if (item) result.push(item);
    }
    return result;
  }

  get size(): number {
    return this.data.length;
  }

  private bubbleUp(index: number): void {
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if ((this.data[parent]?.score ?? 0) < (this.data[index]?.score ?? 0)) {
        [this.data[parent], this.data[index]] = [this.data[index]!, this.data[parent]!];
        index = parent;
      } else break;
    }
  }

  private sinkDown(index: number): void {
    const n = this.data.length;
    while (true) {
      let largest = index;
      const left = 2 * index + 1;
      const right = 2 * index + 2;
      if (left < n && (this.data[left]?.score ?? 0) > (this.data[largest]?.score ?? 0)) largest = left;
      if (right < n && (this.data[right]?.score ?? 0) > (this.data[largest]?.score ?? 0)) largest = right;
      if (largest === index) break;
      [this.data[index], this.data[largest]] = [this.data[largest]!, this.data[index]!];
      index = largest;
    }
  }
}

const ARCHITECTURE_INDICATORS: Array<{
  check: (ctx: ScanContext) => boolean;
  architecture: ArchitectureType;
  weight: number;
  label: string;
}> = [
  { check: c => c.files.has('serverless.yml') || c.files.has('serverless.yaml'), architecture: 'serverless', weight: 10, label: 'serverless.yml detected' },
  { check: c => c.files.has('template.yaml') && c.fileContains('template.yaml', 'AWSTemplateFormatVersion'), architecture: 'serverless', weight: 10, label: 'AWS SAM template' },
  { check: c => c.files.has('function.json'), architecture: 'serverless', weight: 8, label: 'Azure Function function.json' },
  { check: c => c.fileContains('package.json', '@azure/functions'), architecture: 'serverless', weight: 7, label: 'Azure Functions SDK' },
  { check: c => c.fileContains('package.json', '@google-cloud/functions-framework'), architecture: 'serverless', weight: 7, label: 'GCP Functions SDK' },

  { check: c => c.countFiles('docker-compose.yml') + c.countFiles('docker-compose.yaml') > 0 && c.countFilesNamed('Dockerfile') > 2, architecture: 'microservices', weight: 10, label: 'Multiple Dockerfiles + compose' },
  { check: c => c.files.has('k8s') || c.files.has('kubernetes') || c.countFilesWithExt('.yaml', 'kind: Deployment') > 1, architecture: 'microservices', weight: 9, label: 'Kubernetes manifests' },
  { check: c => c.countPackageJsons() > 2, architecture: 'microservices', weight: 8, label: 'Multiple package.json (monorepo)' },
  { check: c => c.subdirs.has('services') && c.countSubdirEntries('services') > 2, architecture: 'microservices', weight: 7, label: 'services/ directory with multiple services' },

  { check: c => c.files.has('istio.yaml') || c.files.has('istio.yml') || c.fileContains('any', 'istio'), architecture: 'service_mesh', weight: 9, label: 'Istio configuration' },
  { check: c => c.fileContains('any', 'linkerd'), architecture: 'service_mesh', weight: 9, label: 'Linkerd configuration' },

  { check: c => c.fileContains('package.json', 'kafkajs') || c.fileContains('package.json', 'kafka-node'), architecture: 'event_driven', weight: 8, label: 'Kafka client dependency' },
  { check: c => c.fileContains('package.json', 'amqplib') || c.fileContains('package.json', 'rabbitmq'), architecture: 'event_driven', weight: 8, label: 'RabbitMQ client dependency' },
  { check: c => c.fileContains('requirements.txt', 'kafka') || c.fileContains('requirements.txt', 'celery'), architecture: 'event_driven', weight: 7, label: 'Kafka/Celery in Python deps' },
  { check: c => c.fileContains('pom.xml', 'spring-kafka') || c.fileContains('pom.xml', 'activemq'), architecture: 'event_driven', weight: 7, label: 'Spring Kafka/ActiveMQ' },

  { check: c => c.fileContains('package.json', 'langchain') || c.fileContains('requirements.txt', 'langchain'), architecture: 'agentic_ai', weight: 10, label: 'LangChain agent framework' },
  { check: c => c.fileContains('package.json', 'openai') && c.codeContains('tool', 'function_call'), architecture: 'agentic_ai', weight: 8, label: 'OpenAI function calling' },
  { check: c => c.fileContains('requirements.txt', 'autogen') || c.fileContains('requirements.txt', 'crewai'), architecture: 'agentic_ai', weight: 9, label: 'Multi-agent framework' },

  { check: c => (c.fileContains('package.json', 'neo4j') || c.fileContains('requirements.txt', 'neo4j')) && c.fileContains('package.json', 'openai'), architecture: 'rag', weight: 9, label: 'Neo4j + LLM (GraphRAG)' },
  { check: c => c.fileContains('package.json', 'pinecone') || c.fileContains('requirements.txt', 'pinecone'), architecture: 'rag', weight: 9, label: 'Pinecone vector store' },
  { check: c => c.fileContains('requirements.txt', 'chromadb') || c.fileContains('requirements.txt', 'weaviate'), architecture: 'rag', weight: 8, label: 'Vector DB (Chroma/Weaviate)' },
  { check: c => c.fileContains('requirements.txt', 'llama_index') || c.fileContains('package.json', 'llamaindex'), architecture: 'rag', weight: 8, label: 'LlamaIndex RAG framework' },

  { check: c => c.fileContains('requirements.txt', 'torch') || c.fileContains('requirements.txt', 'tensorflow'), architecture: 'maas', weight: 7, label: 'ML framework (model serving)' },
  { check: c => c.fileContains('requirements.txt', 'transformers'), architecture: 'maas', weight: 7, label: 'HuggingFace Transformers' },
  { check: c => c.fileContains('requirements.txt', 'triton') || c.files.has('model_config.json'), architecture: 'maas', weight: 8, label: 'Model serving indicators' },

  { check: c => c.files.has('terraform'), architecture: 'microservices', weight: 5, label: 'Terraform IaC' },
  { check: c => c.files.has('pulumi'), architecture: 'microservices', weight: 5, label: 'Pulumi IaC' },

  { check: c => c.fileContains('package.json', 'next') && c.files.has('next.config.js'), architecture: 'jamstack', weight: 8, label: 'Next.js' },
  { check: c => c.fileContains('package.json', 'gatsby'), architecture: 'jamstack', weight: 8, label: 'Gatsby SSG' },
  { check: c => c.fileContains('package.json', 'astro'), architecture: 'islands', weight: 9, label: 'Astro Islands' },

  { check: c => c.files.has('lerna.json') || c.fileContains('package.json', 'workspaces'), architecture: 'micro_frontends', weight: 6, label: 'Monorepo workspaces' },
  { check: c => c.fileContains('package.json', 'module-federation') || c.fileContains('webpack.config.js', 'ModuleFederationPlugin'), architecture: 'micro_frontends', weight: 9, label: 'Webpack Module Federation' },

  { check: c => c.fileContains('pom.xml', 'spring-web') && !c.fileContains('pom.xml', 'spring-cloud'), architecture: 'layered', weight: 7, label: 'Spring MVC layered (no Cloud)' },
  { check: c => c.fileContains('pom.xml', 'javax.persistence') || c.fileContains('pom.xml', 'jakarta.persistence'), architecture: 'layered', weight: 6, label: 'JPA persistence layer (Java)' },

  { check: c => c.countPackageJsons() === 1 && c.countFilesNamed('Dockerfile') <= 1 && c.files.has('package.json'), architecture: 'monolithic', weight: 5, label: 'Single package.json, single Dockerfile' },
  { check: c => c.subdirs.has('src') && c.subdirs.has('modules') && c.countPackageJsons() === 1, architecture: 'modular_monolith', weight: 7, label: 'src/ + modules/ single package' },
  { check: c => c.subdirs.has('plugins') || c.subdirs.has('extensions'), architecture: 'microkernel', weight: 6, label: 'plugins/ or extensions/ directory' },

  { check: c => c.files.has('cells.json') || c.subdirs.has('cells'), architecture: 'cell_based', weight: 8, label: 'Cell-based configuration' },
  { check: c => c.fileContains('any', 'edge function') || c.fileContains('any', 'cloudflare workers'), architecture: 'edge_computing', weight: 8, label: 'Edge function code' },
  { check: c => c.fileContains('package.json', 'apache-spark') || c.fileContains('requirements.txt', 'pyspark'), architecture: 'lambda_kappa', weight: 9, label: 'Apache Spark data processing' },
];

const DEPLOYMENT_STRATEGIES: Record<ArchitectureType, DeploymentStrategy> = {
  monolithic: {
    architecture: 'monolithic', description: 'Single deployable artifact — build once, deploy to a VM or PaaS.',
    buildSteps: ['Install dependencies', 'Run tests', 'Build production bundle', 'Create deployment artifact (zip/jar/binary)'],
    deployTarget: 'VM / PaaS (Heroku, Railway, Render)', dockerizationApproach: 'Single-stage Dockerfile with all code bundled',
    cicdConfig: 'Build → Test → Archive → Deploy', requiredTools: ['docker', 'rsync or scp'],
    canarySupport: false, blueGreenSupport: true, infraAsCode: null,
  },
  modular_monolith: {
    architecture: 'modular_monolith', description: 'Modular code deployed as single unit — ideal for teams avoiding microservice overhead.',
    buildSteps: ['Dependency install', 'Module validation', 'Integration tests', 'Build', 'Deploy single artifact'],
    deployTarget: 'VM / Container (single)', dockerizationApproach: 'Single Dockerfile, environment-specific config via env vars',
    cicdConfig: 'Lint → Test per module → Build → Deploy', requiredTools: ['docker'],
    canarySupport: false, blueGreenSupport: true, infraAsCode: null,
  },
  layered: {
    architecture: 'layered', description: 'N-tier: separate build for each layer but co-deployed.',
    buildSteps: ['Build Data layer', 'Build Business layer', 'Build Presentation layer', 'Integration test', 'Package WAR/JAR'],
    deployTarget: 'App Server (Tomcat, JBoss), VM', dockerizationApproach: 'Multi-stage: compile in JDK, run in JRE',
    cicdConfig: 'Compile → Unit test → Integration test → Package → Deploy', requiredTools: ['maven', 'gradle', 'docker'],
    canarySupport: false, blueGreenSupport: true, infraAsCode: 'Ansible or CloudFormation',
  },
  microkernel: {
    architecture: 'microkernel', description: 'Core system + plugins — deploy core separately from plugin ecosystem.',
    buildSteps: ['Build core', 'Build each plugin', 'Plugin registry update', 'Core deploy', 'Plugin install/activate'],
    deployTarget: 'VM / Container', dockerizationApproach: 'Core image + plugin volume mounts or dynamic loading',
    cicdConfig: 'Build core → Build plugins → Integration test → Publish plugins → Deploy core',
    requiredTools: ['docker', 'npm publish or artifact registry'], canarySupport: true, blueGreenSupport: true, infraAsCode: null,
  },
  microservices: {
    architecture: 'microservices', description: 'Independent services — each has own build/deploy pipeline.',
    buildSteps: ['Per-service: install → test → build image', 'Push to registry', 'Rolling update in K8s/compose'],
    deployTarget: 'Kubernetes / Docker Swarm / ECS', dockerizationApproach: 'Per-service Dockerfile + shared base images',
    cicdConfig: 'Parallel service builds → Integration tests → Push images → K8s rolling deploy',
    requiredTools: ['docker', 'kubectl', 'helm', 'skaffold'], canarySupport: true, blueGreenSupport: true, infraAsCode: 'Terraform + Helm',
  },
  serverless: {
    architecture: 'serverless', description: 'Event-driven functions — package and upload code, no server management.',
    buildSteps: ['Install deps', 'Bundle function code (webpack/esbuild)', 'Run unit tests', 'Deploy via CLI (serverless/SAM/CDK)'],
    deployTarget: 'AWS Lambda / Azure Functions / GCP Cloud Functions', dockerizationApproach: 'Container images for Lambda (optional)',
    cicdConfig: 'Bundle → Test → Deploy functions → Smoke test', requiredTools: ['serverless framework', 'aws-cli', 'sam-cli'],
    canarySupport: true, blueGreenSupport: true, infraAsCode: 'AWS CDK / Terraform',
  },
  service_mesh: {
    architecture: 'service_mesh', description: 'Microservices with dedicated sidecar proxy layer for traffic management.',
    buildSteps: ['Build services + Dockerize', 'Configure Istio/Linkerd policies', 'Deploy to K8s', 'Inject sidecar proxies', 'Configure traffic rules'],
    deployTarget: 'Kubernetes with Istio/Linkerd', dockerizationApproach: 'Per-service image + sidecar injection',
    cicdConfig: 'Build services → Apply service mesh config → Deploy → Verify traffic policies',
    requiredTools: ['kubectl', 'istioctl', 'helm', 'docker'], canarySupport: true, blueGreenSupport: true, infraAsCode: 'Terraform + GitOps',
  },
  event_driven: {
    architecture: 'event_driven', description: 'Event producers/consumers — deploy brokers first, then consumers.',
    buildSteps: ['Broker infra provision (Kafka/RabbitMQ)', 'Build producers', 'Build consumers', 'Deploy in dependency order'],
    deployTarget: 'K8s / Docker Compose / Cloud PaaS', dockerizationApproach: 'Separate images per producer/consumer service',
    cicdConfig: 'Build → Test with mock broker → Integration test → Deploy broker → Deploy services',
    requiredTools: ['docker', 'kubectl', 'kafka-cli'], canarySupport: true, blueGreenSupport: false, infraAsCode: 'Terraform',
  },
  cell_based: {
    architecture: 'cell_based', description: 'Regional deployment cells — deploy each cell independently for blast radius control.',
    buildSteps: ['Build shared components', 'Build cell manifests', 'Deploy gateway cell', 'Deploy regional cells'],
    deployTarget: 'Kubernetes multi-cluster / cloud regions', dockerizationApproach: 'Standardized cell image per region',
    cicdConfig: 'Build cell → Smoke test → Deploy cell-by-cell → Health verify', requiredTools: ['kubectl', 'istio', 'terraform'],
    canarySupport: true, blueGreenSupport: true, infraAsCode: 'Terraform multi-region',
  },
  agentic_ai: {
    architecture: 'agentic_ai', description: 'AI Agent systems — deploy and run "Evaluations" (AI unit tests) before promotion.',
    buildSteps: ['Install AI dependencies', 'Run agent evals (test logic/reasoning)', 'Build agent image', 'Deploy with tool access'],
    deployTarget: 'Container / Serverless / Cloud VM', dockerizationApproach: 'Agent image with tool binaries and LLM API keys',
    cicdConfig: 'Install → Run Evals → Build → Deploy if evals pass', requiredTools: ['docker', 'pytest', 'langsmith or braintrust'],
    canarySupport: true, blueGreenSupport: false, infraAsCode: 'Pulumi',
  },
  rag: {
    architecture: 'rag', description: 'RAG system — sync vector DB alongside code; treat data as a deployment artifact.',
    buildSteps: ['Build app', 'Sync/re-index vector store', 'Run retrieval quality evals', 'Deploy app + updated index'],
    deployTarget: 'Container + Vector DB service', dockerizationApproach: 'App image + separate vector DB service',
    cicdConfig: 'Build → Index data → Eval retrieval quality → Deploy app', requiredTools: ['docker', 'neo4j-cli or pinecone-cli'],
    canarySupport: false, blueGreenSupport: true, infraAsCode: 'Terraform',
  },
  maas: {
    architecture: 'maas', description: 'Model-as-a-Service — deploy model weights/API; track model versions alongside code.',
    buildSteps: ['Package model weights', 'Build serving container', 'Run inference benchmarks', 'Deploy model endpoint'],
    deployTarget: 'GPU instances / BentoML / Triton Inference Server', dockerizationApproach: 'GPU-enabled Docker image with model weights',
    cicdConfig: 'Build → Benchmark → Register model version → Deploy endpoint', requiredTools: ['docker', 'bentoml', 'triton'],
    canarySupport: true, blueGreenSupport: true, infraAsCode: 'Terraform with GPU instance types',
  },
  ai_ran: {
    architecture: 'ai_ran', description: 'AI-integrated 5G/6G RAN — deploy AI at network edge alongside telecom software.',
    buildSteps: ['Build O-RAN components', 'Build AI inference modules', 'Network slice configuration', 'Deploy to edge nodes'],
    deployTarget: 'Edge servers / 5G CPE hardware', dockerizationApproach: 'ARM/x86 multi-arch images for edge hardware',
    cicdConfig: 'Build → Hardware-in-loop tests → Network validation → Roll out edge nodes',
    requiredTools: ['docker buildx', 'ansible', 'o-ran-sc toolkit'], canarySupport: false, blueGreenSupport: false, infraAsCode: 'Ansible',
  },
  data_mesh: {
    architecture: 'data_mesh', description: 'Decentralized data products — each domain team owns build and deploy of their data pipelines.',
    buildSteps: ['Build domain data product', 'Schema validation', 'Data quality tests', 'Publish to data catalog'],
    deployTarget: 'Cloud data warehouse (BigQuery / Snowflake) + data catalog', dockerizationApproach: 'Pipeline container images per domain',
    cicdConfig: 'Validate schema → Test data quality → Deploy pipeline → Register product',
    requiredTools: ['dbt', 'great-expectations', 'docker'], canarySupport: false, blueGreenSupport: false, infraAsCode: 'Terraform + dbt',
  },
  edge_computing: {
    architecture: 'edge_computing', description: 'Deploy to CDN or IoT edge nodes — minimize latency, small footprint.',
    buildSteps: ['Build minimal bundle (tree-shake aggressively)', 'Run edge unit tests', 'Deploy to edge network'],
    deployTarget: 'Cloudflare Workers / Fastly / Edge IoT devices', dockerizationApproach: 'WASM or ultra-minimal container images (<50MB)',
    cicdConfig: 'Build → Bundle optimize → Edge deploy → Latency smoke test', requiredTools: ['wrangler', 'esbuild', 'wasm-pack'],
    canarySupport: true, blueGreenSupport: false, infraAsCode: null,
  },
  lambda_kappa: {
    architecture: 'lambda_kappa', description: 'Dual-mode data processing — batch (Lambda) + stream (Kappa) layers.',
    buildSteps: ['Build batch processor', 'Build stream processor', 'Deploy messaging infra', 'Deploy processors', 'Validate data consistency'],
    deployTarget: 'Spark cluster + Stream processor (Flink/Storm)', dockerizationApproach: 'Separate images for batch and stream jobs',
    cicdConfig: 'Build batch → Build stream → Integration test → Deploy batch → Deploy stream',
    requiredTools: ['spark-submit', 'flink', 'docker', 'kafka'], canarySupport: false, blueGreenSupport: false, infraAsCode: 'Terraform',
  },
  micro_frontends: {
    architecture: 'micro_frontends', description: 'Independent frontend apps composed via Module Federation or iframes.',
    buildSteps: ['Build each micro-frontend independently', 'Publish to CDN/registry', 'Update orchestrator config', 'Deploy shell app'],
    deployTarget: 'CDN + shell app container', dockerizationApproach: 'Static build per team, served from CDN; shell app in container',
    cicdConfig: 'Per-team: build → test → publish. Shell: update manifest → deploy',
    requiredTools: ['webpack', 'module-federation', 'cdn-cli'], canarySupport: true, blueGreenSupport: true, infraAsCode: null,
  },
  islands: {
    architecture: 'islands', description: 'Static HTML with selective JS hydration — minimal JS, maximum performance.',
    buildSteps: ['Build static pages (SSG)', 'Build interactive islands', 'Optimize assets', 'Deploy to CDN'],
    deployTarget: 'CDN (Vercel / Netlify / Cloudflare Pages)', dockerizationApproach: 'Static output, no Docker needed for serving',
    cicdConfig: 'Build → Lighthouse audit → Deploy to CDN → Invalidate cache',
    requiredTools: ['astro', 'cdn-cli'], canarySupport: false, blueGreenSupport: false, infraAsCode: null,
  },
  jamstack: {
    architecture: 'jamstack', description: 'Pre-built static assets + APIs — build at CI time, serve from CDN.',
    buildSteps: ['Fetch data (APIs/CMS)', 'Build static pages', 'Run E2E tests against preview', 'Deploy to CDN'],
    deployTarget: 'CDN (Vercel / Netlify / Cloudflare Pages)', dockerizationApproach: 'No Docker for frontend; API functions deployed separately',
    cicdConfig: 'Build → Preview deploy → E2E test → Production promote',
    requiredTools: ['next.js/gatsby', 'cdn-cli'], canarySupport: false, blueGreenSupport: true, infraAsCode: null,
  },
};

interface ScanContext {
  projectPath: string;
  files: Set<string>;
  subdirs: Set<string>;
  fileContents: Map<string, string>;

  fileContains(fileName: string, substring: string): boolean;
  codeContains(keyword1: string, keyword2: string): boolean;
  countFilesNamed(name: string): number;
  countFiles(name: string): number;
  countPackageJsons(): number;
  countSubdirEntries(dirName: string): number;
  countFilesWithExt(ext: string, contentSubstr?: string): number;
}

function buildScanContext(projectPath: string): ScanContext {
  const files = new Set<string>();
  const subdirs = new Set<string>();
  const fileContents = new Map<string, string>();

  const queue: string[] = [projectPath];
  const IGNORE = new Set(['node_modules', '.git', 'dist', 'build', '__pycache__', 'venv', '.venv', 'target', 'vendor']);

  while (queue.length > 0) {
    const dir = queue.shift()!;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (IGNORE.has(entry.name)) continue;
      if (entry.isDirectory()) {
        subdirs.add(entry.name);
        queue.push(path.join(dir, entry.name));
      } else {
        files.add(entry.name);
        const relPath = path.relative(projectPath, path.join(dir, entry.name));
        const importantFiles = ['package.json', 'requirements.txt', 'pom.xml', 'build.gradle', 'serverless.yml', 'serverless.yaml', 'template.yaml', 'function.json', 'lerna.json', 'composer.json', 'Gemfile', 'go.mod', 'Cargo.toml', 'next.config.js', 'webpack.config.js'];
        if (importantFiles.includes(entry.name)) {
          try {
            fileContents.set(entry.name, fs.readFileSync(path.join(dir, entry.name), 'utf-8').toLowerCase());
          } catch {}
        }
        if (entry.name.endsWith('.yaml') || entry.name.endsWith('.yml')) {
          try {
            const content = fs.readFileSync(path.join(dir, entry.name), 'utf-8').toLowerCase();
            fileContents.set(relPath, content);
          } catch {}
        }
      }
    }
  }

  return {
    projectPath,
    files,
    subdirs,
    fileContents,
    fileContains(fileName: string, substring: string): boolean {
      if (fileName === 'any') {
        for (const content of fileContents.values()) {
          if (content.includes(substring.toLowerCase())) return true;
        }
        return false;
      }
      const content = fileContents.get(fileName) || fileContents.get(path.basename(fileName)) || '';
      return content.includes(substring.toLowerCase());
    },
    codeContains(k1: string, k2: string): boolean {
      for (const content of fileContents.values()) {
        if (content.includes(k1.toLowerCase()) && content.includes(k2.toLowerCase())) return true;
      }
      return false;
    },
    countFilesNamed(name: string): number {
      let count = 0;
      for (const f of files) {
        if (f === name) count++;
      }
      return count;
    },
    countFiles(name: string): number {
      return files.has(name) ? 1 : 0;
    },
    countPackageJsons(): number {
      let count = 0;
      for (const f of files) {
        if (f === 'package.json') count++;
      }
      return count;
    },
    countSubdirEntries(dirName: string): number {
      const target = path.join(projectPath, dirName);
      try {
        return fs.readdirSync(target).length;
      } catch {
        return 0;
      }
    },
    countFilesWithExt(ext: string, contentSubstr?: string): number {
      let count = 0;
      for (const [relPath, content] of fileContents.entries()) {
        if (relPath.endsWith(ext)) {
          if (!contentSubstr || content.includes(contentSubstr.toLowerCase())) count++;
        }
      }
      return count;
    },
  };
}

class ArchitectureDetectorService {
  async detectArchitecture(projectId: string, localPath: string, codeGraph?: CodeGraph): Promise<ArchitectureReport> {
    logger.info('Starting architecture detection', { projectId, localPath });

    if (!fs.existsSync(localPath)) {
      throw new Error(`Project path not found: ${localPath}`);
    }

    const ctx = buildScanContext(localPath);
    const heap = new MaxHeap();
    const signalMap: Map<ArchitectureType, ArchitectureSignal> = new Map();

    for (const indicator of ARCHITECTURE_INDICATORS) {
      let matched = false;
      try {
        matched = indicator.check(ctx);
      } catch {
        matched = false;
      }

      if (matched) {
        const existing = signalMap.get(indicator.architecture);
        if (existing) {
          existing.score += indicator.weight;
          existing.indicators.push(indicator.label);
        } else {
          signalMap.set(indicator.architecture, {
            architecture: indicator.architecture,
            score: indicator.weight,
            indicators: [indicator.label],
          });
        }
      }
    }

    for (const signal of signalMap.values()) {
      heap.insert(signal);
    }

    const ranked = heap.toSortedArray();

    if (ranked.length === 0) {
      ranked.push({ architecture: 'monolithic', score: 3, indicators: ['Default: no strong signals detected'] });
    }

    const primary = ranked[0]!;
    const secondary = ranked.slice(1, 3).map(s => s.architecture);

    const totalScore = ranked.reduce((sum, s) => sum + s.score, 0);
    const confidence = totalScore > 0 ? Math.min(Math.round((primary.score / totalScore) * 100), 95) : 50;

    const graphSummary = codeGraph ? this.buildGraphSummary(codeGraph) : 'No code graph available.';
    const llmReasoning = await this.getLLMReasoning(projectId, ranked, graphSummary);

    const deploymentStrategy = DEPLOYMENT_STRATEGIES[primary.architecture] || DEPLOYMENT_STRATEGIES.monolithic;

    const report: ArchitectureReport = {
      projectId,
      detectedArchitectures: ranked,
      primaryArchitecture: primary.architecture,
      confidence,
      llmReasoning,
      deploymentStrategy,
      secondaryArchitectures: secondary,
      analysedAt: new Date().toISOString(),
    };

    await this.persistReportToNeo4j(report);
    logger.info('Architecture detection complete', { projectId, primary: primary.architecture, confidence });
    return report;
  }

  private buildGraphSummary(codeGraph: CodeGraph): string {
    const lines = [
      `Files: ${codeGraph.totalFiles}`,
      `Primary language: ${codeGraph.languageProfile.primary}`,
      `Frameworks: ${codeGraph.languageProfile.frameworks.join(', ') || 'none'}`,
      `Cycles: ${codeGraph.cycles.length}`,
      `Import relationships: ${codeGraph.edges.length}`,
    ];
    return lines.join(', ');
  }

  private async getLLMReasoning(projectId: string, ranked: ArchitectureSignal[], graphSummary: string): Promise<string> {
    const top3 = ranked.slice(0, 3).map(s => `${s.architecture} (score: ${s.score}, signals: ${s.indicators.join('; ')})`).join('\n');
    const prompt = `You are an expert software architect. Analyze the following CI/CD signals for project ${projectId}.

Top architecture candidates (by evidence score):
${top3}

Code graph summary: ${graphSummary}

In 2-3 sentences, explain why the top architecture is the best match and what that means for the CI/CD pipeline. Be specific and concise.`;

    try {
      const response = await callLLM([{ role: 'user', content: prompt }], { temperature: 0.1, maxTokens: 300 });
      return response.content;
    } catch (error) {
      return `Primary architecture detected as ${ranked[0]?.architecture} based on ${ranked[0]?.indicators.join(', ') || 'project structure analysis'}.`;
    }
  }

  async getReport(projectId: string): Promise<ArchitectureReport | null> {
    try {
      const records = await neo4jService.executeQuery<any>(
        `MATCH (ar:ArchitectureReport {projectId: $projectId}) RETURN ar ORDER BY ar.analysedAt DESC LIMIT 1`,
        { projectId }
      );
      if (records.length === 0) return null;
      const ar = records[0].ar.properties;
      return {
        projectId: ar.projectId,
        detectedArchitectures: JSON.parse(ar.detectedArchitectures || '[]'),
        primaryArchitecture: ar.primaryArchitecture as ArchitectureType,
        confidence: typeof ar.confidence === 'object' ? ar.confidence.low ?? ar.confidence : Number(ar.confidence),
        llmReasoning: ar.llmReasoning,
        deploymentStrategy: JSON.parse(ar.deploymentStrategy || '{}'),
        secondaryArchitectures: JSON.parse(ar.secondaryArchitectures || '[]'),
        analysedAt: ar.analysedAt,
      };
    } catch (error) {
      return null;
    }
  }

  getAllStrategies(): DeploymentStrategy[] {
    return Object.values(DEPLOYMENT_STRATEGIES);
  }

  private async persistReportToNeo4j(report: ArchitectureReport): Promise<void> {
    try {
      await neo4jService.executeQuery(
        `MERGE (ar:ArchitectureReport {projectId: $projectId})
         ON CREATE SET ar.createdAt = datetime()
         SET ar.primaryArchitecture = $primaryArchitecture,
             ar.confidence = $confidence,
             ar.llmReasoning = $llmReasoning,
             ar.detectedArchitectures = $detectedArchitectures,
             ar.secondaryArchitectures = $secondaryArchitectures,
             ar.deploymentStrategy = $deploymentStrategy,
             ar.analysedAt = $analysedAt,
             ar.updatedAt = datetime()
         WITH ar
         MERGE (proj:DownloadedProject {id: $projectId})
         MERGE (ar)-[:ANALYZES]->(proj)`,
        {
          projectId: report.projectId,
          primaryArchitecture: report.primaryArchitecture,
          confidence: report.confidence,
          llmReasoning: report.llmReasoning,
          detectedArchitectures: JSON.stringify(report.detectedArchitectures),
          secondaryArchitectures: JSON.stringify(report.secondaryArchitectures),
          deploymentStrategy: JSON.stringify(report.deploymentStrategy),
          analysedAt: report.analysedAt,
        }
      );
    } catch (error) {
      logger.warn('Failed to persist architecture report', { error });
    }
  }
}

export const architectureDetectorService = new ArchitectureDetectorService();
