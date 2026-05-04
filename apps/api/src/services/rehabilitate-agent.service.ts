import { neo4jService } from './neo4j.service.js';
import { logger } from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

export interface InstructionEntry {
  id: string;
  type: 'build' | 'test' | 'deploy' | 'rollback' | 'general';
  serviceName: string;
  workflowPattern: string;
  instructions: string;
  conditions?: Record<string, any>;
  priority: number;
  successCount: number;
  failureCount: number;
  createdAt: string;
  updatedAt: string;
  metadata?: Record<string, any>;
}

export interface ErrorPatternEntry {
  id: string;
  workflowPattern: string;
  errorType: string;
  errorMessage: string;
  occurrences: number;
  lastOccurred: string;
  suggestedFix?: string;
  resolvedBy?: string;
  isResolved: boolean;
}

export interface LearnFromSuccessInput {
  workflowPattern: string;
  serviceName: string;
  instructionType: InstructionEntry['type'];
  instructions: string;
  conditions?: Record<string, any>;
}

export interface RecordErrorInput {
  workflowPattern: string;
  errorType: string;
  errorMessage: string;
  suggestedFix?: string;
}

export interface AddInstructionInput {
  type: InstructionEntry['type'];
  serviceName: string;
  workflowPattern: string;
  instructions: string;
  conditions?: Record<string, any>;
  priority?: number;
}

class RehabilitateAgentService {
  async addInstructionNode(input: AddInstructionInput): Promise<InstructionEntry> {
    const id = uuidv4();
    const now = new Date().toISOString();
    const entry: InstructionEntry = {
      id,
      type: input.type,
      serviceName: input.serviceName,
      workflowPattern: input.workflowPattern,
      instructions: input.instructions,
      conditions: input.conditions || {},
      priority: input.priority ?? 5,
      successCount: 0,
      failureCount: 0,
      createdAt: now,
      updatedAt: now,
      metadata: {},
    };

    await neo4jService.executeQuery(
      `MERGE (i:Instruction {id: $id})
       SET i.type = $type,
           i.serviceName = $serviceName,
           i.workflowPattern = $workflowPattern,
           i.instructions = $instructions,
           i.conditions = $conditions,
           i.priority = $priority,
           i.successCount = $successCount,
           i.failureCount = $failureCount,
           i.updatedAt = datetime()
       ON CREATE SET i.createdAt = datetime()
       WITH i
       MERGE (s:Service {name: $serviceName})
       ON CREATE SET s.createdAt = datetime()
       MERGE (s)-[:HAS_INSTRUCTION]->(i)`,
      {
        id: entry.id,
        type: entry.type,
        serviceName: entry.serviceName,
        workflowPattern: entry.workflowPattern,
        instructions: entry.instructions,
        conditions: JSON.stringify(entry.conditions),
        priority: entry.priority,
        successCount: entry.successCount,
        failureCount: entry.failureCount,
      }
    );

    logger.info('Instruction node added by rehabilitate agent', { id, serviceName: input.serviceName });
    return entry;
  }

  async updateInstruction(instructionId: string, newInstructions: string, reason: string): Promise<void> {
    await neo4jService.executeQuery(
      `MATCH (i:Instruction {id: $id})
       SET i.instructions = $instructions,
           i.updatedAt = datetime(),
           i.lastUpdateReason = $reason`,
      { id: instructionId, instructions: newInstructions, reason }
    );
    logger.info('Instruction updated', { instructionId, reason });
  }

  async recordError(input: RecordErrorInput): Promise<ErrorPatternEntry> {
    const patternHash = Buffer.from(`${input.workflowPattern}:${input.errorType}`).toString('base64').slice(0, 24);
    const now = new Date().toISOString();

    const existing = await neo4jService.executeQuery<any>(
      `MATCH (ep:ErrorPattern {patternHash: $patternHash}) RETURN ep`,
      { patternHash }
    );

    if (existing.length > 0) {
      await neo4jService.executeQuery(
        `MATCH (ep:ErrorPattern {patternHash: $patternHash})
         SET ep.occurrences = ep.occurrences + 1,
             ep.lastOccurred = $now,
             ep.suggestedFix = COALESCE($fix, ep.suggestedFix)`,
        { patternHash, now, fix: input.suggestedFix || null }
      );
      const updated = existing[0].ep.properties;
      return {
        id: updated.id,
        workflowPattern: input.workflowPattern,
        errorType: input.errorType,
        errorMessage: input.errorMessage,
        occurrences: (updated.occurrences || 1) + 1,
        lastOccurred: now,
        suggestedFix: input.suggestedFix || updated.suggestedFix,
        isResolved: updated.isResolved === true,
      };
    }

    const id = uuidv4();
    const entry: ErrorPatternEntry = {
      id,
      workflowPattern: input.workflowPattern,
      errorType: input.errorType,
      errorMessage: input.errorMessage,
      occurrences: 1,
      lastOccurred: now,
      suggestedFix: input.suggestedFix,
      isResolved: false,
    };

    await neo4jService.executeQuery(
      `CREATE (ep:ErrorPattern {
         id: $id,
         patternHash: $patternHash,
         workflowPattern: $workflowPattern,
         errorType: $errorType,
         errorMessage: $errorMessage,
         occurrences: 1,
         lastOccurred: $now,
         suggestedFix: $fix,
         isResolved: false,
         createdAt: datetime()
       })`,
      {
        id,
        patternHash,
        workflowPattern: input.workflowPattern,
        errorType: input.errorType,
        errorMessage: input.errorMessage,
        now,
        fix: input.suggestedFix || null,
      }
    );

    logger.info('Error pattern recorded', { id, workflowPattern: input.workflowPattern });
    return entry;
  }

  async getErrorPatterns(workflowPattern?: string): Promise<ErrorPatternEntry[]> {
    const records = workflowPattern
      ? await neo4jService.executeQuery<any>(
          `MATCH (ep:ErrorPattern) WHERE ep.workflowPattern = $pattern RETURN ep ORDER BY ep.occurrences DESC`,
          { pattern: workflowPattern }
        )
      : await neo4jService.executeQuery<any>(
          `MATCH (ep:ErrorPattern) RETURN ep ORDER BY ep.occurrences DESC LIMIT 50`,
          {}
        );

    return records.map((r: any) => {
      const p = r.ep.properties;
      return {
        id: p.id,
        workflowPattern: p.workflowPattern,
        errorType: p.errorType,
        errorMessage: p.errorMessage,
        occurrences: p.occurrences,
        lastOccurred: p.lastOccurred,
        suggestedFix: p.suggestedFix,
        isResolved: p.isResolved === true,
      };
    });
  }

  async learnFromSuccess(input: LearnFromSuccessInput): Promise<void> {
    const existing = await neo4jService.executeQuery<any>(
      `MATCH (i:Instruction {workflowPattern: $pattern, serviceName: $service, type: $type})
       RETURN i LIMIT 1`,
      { pattern: input.workflowPattern, service: input.serviceName, type: input.instructionType }
    );

    if (existing.length > 0) {
      const id = existing[0].i.properties.id;
      await neo4jService.executeQuery(
        `MATCH (i:Instruction {id: $id})
         SET i.successCount = i.successCount + 1,
             i.instructions = $instructions,
             i.updatedAt = datetime()`,
        { id, instructions: input.instructions }
      );
      logger.info('Instruction reinforced from success', { id });
    } else {
      await this.addInstructionNode({
        type: input.instructionType,
        serviceName: input.serviceName,
        workflowPattern: input.workflowPattern,
        instructions: input.instructions,
        conditions: input.conditions,
      });
    }

    await neo4jService.executeQuery(
      `MATCH (ep:ErrorPattern {workflowPattern: $pattern, isResolved: false})
       SET ep.isResolved = true, ep.resolvedAt = datetime()`,
      { pattern: input.workflowPattern }
    );
  }

  async resolveErrorPattern(patternId: string, resolution: string): Promise<void> {
    await neo4jService.executeQuery(
      `MATCH (ep:ErrorPattern {id: $id})
       SET ep.isResolved = true,
           ep.resolvedBy = $resolution,
           ep.resolvedAt = datetime()`,
      { id: patternId, resolution }
    );
    logger.info('Error pattern resolved', { patternId });
  }

  async getInstructionsForWorkflow(workflowPattern: string, serviceName?: string): Promise<InstructionEntry[]> {
    const records = serviceName
      ? await neo4jService.executeQuery<any>(
          `MATCH (i:Instruction)
           WHERE i.workflowPattern = $pattern AND i.serviceName = $service
           RETURN i ORDER BY i.priority DESC, i.successCount DESC`,
          { pattern: workflowPattern, service: serviceName }
        )
      : await neo4jService.executeQuery<any>(
          `MATCH (i:Instruction)
           WHERE i.workflowPattern = $pattern
           RETURN i ORDER BY i.priority DESC, i.successCount DESC`,
          { pattern: workflowPattern }
        );

    return records.map((r: any) => {
      const p = r.i.properties;
      return {
        id: p.id,
        type: p.type,
        serviceName: p.serviceName,
        workflowPattern: p.workflowPattern,
        instructions: p.instructions,
        conditions: p.conditions ? JSON.parse(p.conditions) : {},
        priority: p.priority || 5,
        successCount: p.successCount || 0,
        failureCount: p.failureCount || 0,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        metadata: {},
      };
    });
  }

  asMcpTools() {
    return [
      {
        name: 'add_instruction_node',
        description: 'Add or update an instruction in the main application graph for a specific service and workflow pattern. Use this when you discover the correct way to build/test/deploy a service.',
        inputSchema: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['build', 'test', 'deploy', 'rollback', 'general'] },
            serviceName: { type: 'string' },
            workflowPattern: { type: 'string' },
            instructions: { type: 'string' },
            priority: { type: 'number' },
          },
          required: ['type', 'serviceName', 'workflowPattern', 'instructions'],
        },
        handler: (args: AddInstructionInput) => this.addInstructionNode(args),
      },
      {
        name: 'record_error_pattern',
        description: 'Record an error that occurred during a workflow so that future users with the same pattern can be warned or given a fix.',
        inputSchema: {
          type: 'object',
          properties: {
            workflowPattern: { type: 'string' },
            errorType: { type: 'string' },
            errorMessage: { type: 'string' },
            suggestedFix: { type: 'string' },
          },
          required: ['workflowPattern', 'errorType', 'errorMessage'],
        },
        handler: (args: RecordErrorInput) => this.recordError(args),
      },
      {
        name: 'learn_from_success',
        description: 'Store successful instructions so they can be reused and improve future guidance for the same workflow.',
        inputSchema: {
          type: 'object',
          properties: {
            workflowPattern: { type: 'string' },
            serviceName: { type: 'string' },
            instructionType: { type: 'string' },
            instructions: { type: 'string' },
          },
          required: ['workflowPattern', 'serviceName', 'instructionType', 'instructions'],
        },
        handler: (args: LearnFromSuccessInput) => this.learnFromSuccess(args),
      },
      {
        name: 'get_error_patterns',
        description: 'Retrieve known error patterns for a workflow. Use before giving instructions to warn the user of common pitfalls.',
        inputSchema: {
          type: 'object',
          properties: {
            workflowPattern: { type: 'string' },
          },
          required: [],
        },
        handler: (args: { workflowPattern?: string }) => this.getErrorPatterns(args.workflowPattern),
      },
      {
        name: 'get_instructions_for_workflow',
        description: 'Retrieve stored instructions for a specific workflow pattern and optional service. Higher priority and success count means more reliable.',
        inputSchema: {
          type: 'object',
          properties: {
            workflowPattern: { type: 'string' },
            serviceName: { type: 'string' },
          },
          required: ['workflowPattern'],
        },
        handler: (args: { workflowPattern: string; serviceName?: string }) =>
          this.getInstructionsForWorkflow(args.workflowPattern, args.serviceName),
      },
      {
        name: 'update_instruction',
        description: 'Update an existing instruction node with corrected instructions and the reason for the update.',
        inputSchema: {
          type: 'object',
          properties: {
            instructionId: { type: 'string' },
            newInstructions: { type: 'string' },
            reason: { type: 'string' },
          },
          required: ['instructionId', 'newInstructions', 'reason'],
        },
        handler: (args: { instructionId: string; newInstructions: string; reason: string }) =>
          this.updateInstruction(args.instructionId, args.newInstructions, args.reason),
      },
    ];
  }
}

export const rehabilitateAgentService = new RehabilitateAgentService();
