/**
 * Activity Service
 * Handles recording and retrieving user activity logs
 */

import { v4 as uuidv4 } from 'uuid';
import neo4j, { type Driver } from 'neo4j-driver';
import { type Activity, ActivityAction } from '../types/user.types.js';

export interface ActivityInput {
  userId: string;
  action: ActivityAction;
  resource: string;
  resourceId: string;
  details?: Record<string, any>;
  ipAddress?: string;
  status: 'success' | 'failure';
}

export class ActivityService {
  private neo4j: Driver;

  constructor() {
    this.neo4j = neo4j.driver(
      process.env.NEO4J_URI || 'bolt://localhost:7687',
      neo4j.auth.basic(
        process.env.NEO4J_USERNAME || 'neo4j',
        process.env.NEO4J_PASSWORD || 'callistoai123'
      ),
      {
        maxConnectionPoolSize: 50,
        connectionAcquisitionTimeout: 60000,
      }
    );
  }

  /**
   * Record a user activity
   */
  async recordActivity(input: ActivityInput): Promise<Activity> {
    try {
      const activityId = uuidv4();
      const timestamp = new Date();

      const session = this.neo4j.session();
      try {
        await session.run(
          `CREATE (a:Activity {
            id: $id,
            userId: $userId,
            action: $action,
            resource: $resource,
            resourceId: $resourceId,
            details: $details,
            ipAddress: $ipAddress,
            timestamp: $timestamp,
            status: $status
          })
          WITH a
          MATCH (u:User {id: $userId})
          CREATE (u)-[:HAS_ACTIVITY]->(a)
          RETURN a`,
          {
            id: activityId,
            userId: input.userId,
            action: input.action,
            resource: input.resource,
            resourceId: input.resourceId,
            details: input.details ? JSON.stringify(input.details) : null,
            ipAddress: input.ipAddress || null,
            timestamp: timestamp.toISOString(),
            status: input.status,
          }
        );

        return {
          id: activityId,
          userId: input.userId,
          action: input.action,
          resource: input.resource,
          resourceId: input.resourceId,
          details: input.details,
          ipAddress: input.ipAddress,
          timestamp,
          status: input.status,
        };
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to record activity: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get user activities
   */
  async getUserActivities(
    userId: string,
    limit = 50,
    skip = 0,
    action?: ActivityAction
  ): Promise<Activity[]> {
    try {
      const session = this.neo4j.session();
      try {
        let query = `MATCH (u:User {id: $userId})-[:HAS_ACTIVITY]->(a:Activity)`;

        if (action) {
          query += ` WHERE a.action = $action`;
        }

        query += ` RETURN a ORDER BY a.timestamp DESC SKIP $skip LIMIT $limit`;

        const params: any = { userId, skip, limit };
        if (action) {
          params.action = action;
        }

        const result = await session.run(query, params);

        return result.records.map((record:any) => this.mapNodeToActivity(record.get('a')));
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to get user activities: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get activities by action type
   */
  async getActivitiesByAction(
    action: ActivityAction,
    limit = 50,
    skip = 0
  ): Promise<Activity[]> {
    try {
      const session = this.neo4j.session();
      try {
        const result = await session.run(
          `MATCH (a:Activity {action: $action})
           RETURN a ORDER BY a.timestamp DESC SKIP $skip LIMIT $limit`,
          { action, skip, limit }
        );

        return result.records.map((record:any) => this.mapNodeToActivity(record.get('a')));
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to get activities: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get activities for a specific resource
   */
  async getResourceActivities(
    resourceId: string,
    limit = 50,
    skip = 0
  ): Promise<Activity[]> {
    try {
      const session = this.neo4j.session();
      try {
        const result = await session.run(
          `MATCH (a:Activity {resourceId: $resourceId})
           RETURN a ORDER BY a.timestamp DESC SKIP $skip LIMIT $limit`,
          { resourceId, skip, limit }
        );

        return result.records.map((record:any) => this.mapNodeToActivity(record.get('a')));
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to get resource activities: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get user activity summary (count by action)
   */
  async getUserActivitySummary(userId: string): Promise<Record<string, number>> {
    try {
      const session = this.neo4j.session();
      try {
        const result = await session.run(
          `MATCH (u:User {id: $userId})-[:HAS_ACTIVITY]->(a:Activity)
           RETURN a.action as action, count(*) as count
           ORDER BY count DESC`,
          { userId }
        );

        const summary: Record<string, number> = {};
        result.records.forEach((record:any) => {
          summary[record.get('action')] = record.get('count').toNumber();
        });

        return summary;
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to get activity summary: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get recent activities (global)
   */
  async getRecentActivities(limit = 100): Promise<Activity[]> {
    try {
      const session = this.neo4j.session();
      try {
        const result = await session.run(
          `MATCH (a:Activity)
           RETURN a ORDER BY a.timestamp DESC LIMIT $limit`,
          { limit }
        );

        return result.records.map((record:any) => this.mapNodeToActivity(record.get('a')));
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to get recent activities: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get activity statistics
   */
  async getActivityStats(userId?: string): Promise<{
    totalActivities: number;
    activitiesByAction: Record<string, number>;
    lastActivity?: Date;
  }> {
    try {
      const session = this.neo4j.session();
      try {
        let query = 'MATCH (a:Activity)';
        const params: any = {};

        if (userId) {
          query += ` WHERE a.userId = $userId`;
          params.userId = userId;
        }

        const countResult = await session.run(`${query} RETURN count(a) as count`, params);
        const totalActivities = countResult.records[0]?.get('count').toNumber() || 0;

        const actionResult = await session.run(
          `${query} RETURN a.action as action, count(*) as count ORDER BY count DESC`,
          params
        );

        const activitiesByAction: Record<string, number> = {};
        actionResult.records.forEach((record:any) => {
          activitiesByAction[record.get('action')] = record.get('count').toNumber();
        });

        const lastActivityResult = await session.run(
          `${query} RETURN a.timestamp as timestamp ORDER BY a.timestamp DESC LIMIT 1`,
          params
        );

        const lastActivity = lastActivityResult.records[0]
          ? new Date(lastActivityResult.records[0].get('timestamp'))
          : undefined;

        return {
          totalActivities,
          activitiesByAction,
          lastActivity,
        };
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to get activity stats: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Helper: Map Neo4j node to Activity object
   */
  private mapNodeToActivity(node: any): Activity {
    const properties = node.properties;
    return {
      id: properties.id,
      userId: properties.userId,
      action: properties.action,
      resource: properties.resource,
      resourceId: properties.resourceId,
      details: properties.details ? JSON.parse(properties.details) : undefined,
      ipAddress: properties.ipAddress,
      timestamp: new Date(properties.timestamp),
      status: properties.status,
    };
  }
}

// Export singleton instance
export const activityService = new ActivityService();
