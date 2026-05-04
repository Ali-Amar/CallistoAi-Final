/**
 * useMCPTools Hook
 * Fetch available MCP tools for toolkit page
 */

import { useState, useEffect } from 'react';
import axios from 'axios';

export interface MCPTool {
  name: string;
  category: 'jenkins' | 'neo4j' | 'kafka' | 'redis';
  description: string;
  inputSchema?: Record<string, any>;
  icon?: string;
}

export interface MCPToolsResponse {
  tools: MCPTool[];
  categories: {
    jenkins: number;
    neo4j: number;
    kafka: number;
    redis: number;
  };
  total: number;
  timestamp: string;
}

export interface MCPToolStats {
  totalTools: number;
  jenkins: number;
  neo4j: number;
  kafka: number;
  redis: number;
  categories: number;
}

export interface CategoryBreakdown {
  [key: string]: {
    count: number;
    percentage: number;
    tools: string[];
  };
}

interface UseMCPToolsReturn {
  tools: MCPTool[];
  stats: MCPToolStats | null;
  categoryBreakdown: CategoryBreakdown | null;
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
  toolsByCategory: (category: string) => MCPTool[];
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

export function useMCPTools(): UseMCPToolsReturn {
  const [tools, setTools] = useState<MCPTool[]>([]);
  const [stats, setStats] = useState<MCPToolStats | null>(null);
  const [categoryBreakdown, setCategoryBreakdown] = useState<CategoryBreakdown | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchTools = async () => {
    try {
      setError(null);
      setIsLoading(true);

      // Fetch all tools
      const toolsResponse = await axios.get<MCPToolsResponse>(`${API_BASE_URL}/mcp/tools`, {
        timeout: 5000,
      });

      setTools(toolsResponse.data.tools);

      // Fetch stats
      const statsResponse = await axios.get(`${API_BASE_URL}/mcp/stats/summary`, {
        timeout: 5000,
      });

      setStats(statsResponse.data.summary);
      setCategoryBreakdown(statsResponse.data.categoryBreakdown);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to fetch MCP tools');
      setError(error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTools();
  }, []);

  const toolsByCategory = (category: string): MCPTool[] => {
    return tools.filter(tool => tool.category === category);
  };

  return {
    tools,
    stats,
    categoryBreakdown,
    isLoading,
    error,
    refetch: fetchTools,
    toolsByCategory,
  };
}
