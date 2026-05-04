/**
 * useGraph Hook
 * Fetch and manage graph visualization data from Neo4j
 */

import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

export interface GraphNode {
  id: string;
  label: string;
  type: 'Service' | 'Build' | 'Environment' | 'Error' | 'Dependency';
  properties: Record<string, any>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  type: string;
}

export interface FullGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metadata: {
    totalNodes: number;
    totalEdges: number;
    nodeTypes: Record<string, number>;
    edgeTypes: Record<string, number>;
  };
}

interface UseGraphReturn {
  graph: FullGraph;
  isLoading: boolean;
  error: Error | null;
  fetchFullGraph: () => Promise<void>;
  fetchSubgraph: (serviceName: string) => Promise<void>;
  refetch: () => Promise<void>;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

const DEFAULT_GRAPH: FullGraph = {
  nodes: [],
  edges: [],
  metadata: {
    totalNodes: 0,
    totalEdges: 0,
    nodeTypes: {},
    edgeTypes: {},
  },
};

export function useGraph(): UseGraphReturn {
  const [graph, setGraph] = useState<FullGraph>(DEFAULT_GRAPH);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchFullGraph = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await axios.get<FullGraph>(`${API_BASE_URL}/graph/full`);
      setGraph(response.data || DEFAULT_GRAPH);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to fetch graph');
      setError(error);
      console.error('Error fetching graph:', error);
      // Set default graph on error so UI doesn't break
      setGraph(DEFAULT_GRAPH);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchSubgraph = useCallback(async (serviceName: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await axios.get<FullGraph>(
        `${API_BASE_URL}/graph/subgraph/${serviceName}`
      );
      setGraph(response.data || DEFAULT_GRAPH);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to fetch subgraph');
      setError(error);
      console.error('Error fetching subgraph:', error);
      // Set default graph on error so UI doesn't break
      setGraph(DEFAULT_GRAPH);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refetch = useCallback(async () => {
    await fetchFullGraph();
  }, [fetchFullGraph]);

  useEffect(() => {
    fetchFullGraph();
  }, [fetchFullGraph]);

  return {
    graph,
    isLoading,
    error,
    fetchFullGraph,
    fetchSubgraph,
    refetch,
  };
}
