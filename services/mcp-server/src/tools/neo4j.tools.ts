import { z } from 'zod';

/**
 * Neo4j GraphRAG Tools - 10 tools for knowledge graph operations
 * These tools expose Neo4j graph database capabilities for intelligent CI/CD insights
 */

export const neo4jTools = {
  // 1. Get build instructions from graph
  get_build_instructions: {
    name: 'get_build_instructions',
    description: 'Retrieve step-by-step build instructions for a service from the knowledge graph',
    inputSchema: z.object({
      service: z.string().describe('Service name (e.g., "api", "worker", "ui")'),
      task: z.enum(['build', 'test', 'deploy']).describe('Task type')
    })
  },

  // 2. Query dependency graph
  query_dependency_graph: {
    name: 'query_dependency_graph',
    description: 'Query the dependency graph for a service to understand upstream/downstream dependencies',
    inputSchema: z.object({
      service: z.string().describe('Service name'),
      direction: z.enum(['upstream', 'downstream', 'both']).default('both').describe('Dependency direction'),
      depth: z.number().optional().default(3).describe('Graph traversal depth (default: 3)')
    })
  },

  // 3. Find circular dependencies
  find_circular_dependencies: {
    name: 'find_circular_dependencies',
    description: 'Detect circular dependencies in the service graph',
    inputSchema: z.object({
      service: z.string().optional().describe('Specific service to check (omit for all services)')
    })
  },

  // 4. Analyze failure patterns
  analyze_failure_patterns: {
    name: 'analyze_failure_patterns',
    description: 'Analyze historical build failures to identify patterns and common issues',
    inputSchema: z.object({
      service: z.string().optional().describe('Specific service (omit for all services)'),
      timeRange: z.enum(['24h', '7d', '30d', '90d']).default('7d').describe('Time range for analysis'),
      minOccurrences: z.number().optional().default(2).describe('Minimum failure occurrences to report')
    })
  },

  // 5. Get service metadata
  get_service_metadata: {
    name: 'get_service_metadata',
    description: 'Retrieve comprehensive metadata about a service from the graph',
    inputSchema: z.object({
      service: z.string().describe('Service name')
    })
  },

  // 6. Find similar failures
  find_similar_failures: {
    name: 'find_similar_failures',
    description: 'Find builds with similar failure signatures to help diagnose issues',
    inputSchema: z.object({
      errorMessage: z.string().describe('Error message or stack trace to search for'),
      service: z.string().optional().describe('Specific service (omit for all services)'),
      limit: z.number().optional().default(5).describe('Number of similar failures to return')
    })
  },

  // 7. Get build timeline
  get_build_timeline: {
    name: 'get_build_timeline',
    description: 'Get a timeline of builds for a service showing status and duration',
    inputSchema: z.object({
      service: z.string().describe('Service name'),
      startDate: z.string().optional().describe('Start date (ISO format, omit for last 7 days)'),
      endDate: z.string().optional().describe('End date (ISO format, omit for today)')
    })
  },

  // 8. Get dependency impact
  get_dependency_impact: {
    name: 'get_dependency_impact',
    description: 'Analyze the impact of changing a dependency on dependent services',
    inputSchema: z.object({
      dependency: z.string().describe('Dependency name (e.g., "express", "neo4j-driver")'),
      version: z.string().optional().describe('Specific version to analyze')
    })
  },

  // 9. Store build result
  store_build_result: {
    name: 'store_build_result',
    description: 'Store a build result in the knowledge graph for future analysis',
    inputSchema: z.object({
      service: z.string().describe('Service name'),
      buildNumber: z.number().describe('Build number'),
      status: z.enum(['success', 'failure', 'unstable', 'aborted']).describe('Build status'),
      duration: z.number().describe('Build duration in milliseconds'),
      branch: z.string().describe('Git branch'),
      commit: z.string().describe('Git commit hash'),
      errorMessage: z.string().optional().describe('Error message if build failed'),
      testResults: z.object({
        total: z.number(),
        passed: z.number(),
        failed: z.number(),
        skipped: z.number()
      }).optional().describe('Test result summary')
    })
  },

  // 10. Search knowledge graph
  search_knowledge_graph: {
    name: 'search_knowledge_graph',
    description: 'Perform a full-text search across the knowledge graph',
    inputSchema: z.object({
      query: z.string().describe('Search query'),
      entityType: z.enum(['service', 'dependency', 'build', 'error', 'all']).default('all').describe('Type of entity to search'),
      limit: z.number().optional().default(10).describe('Maximum results to return')
    })
  }
};

export type Neo4jToolName = keyof typeof neo4jTools;
