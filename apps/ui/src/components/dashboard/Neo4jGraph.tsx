import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Loader2, RefreshCw, Network, TrendingUp } from 'lucide-react';

export interface GraphNode {
  id: string;
  label: string;
  type: string;
  properties?: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: string;
  properties?: Record<string, unknown>;
}

export interface Neo4jGraphProps {
  query?: string;
  onQueryChange?: (query: string) => void;
  isLoading?: boolean;
  nodes?: GraphNode[];
  edges?: GraphEdge[];
}

const defaultQuery = `
MATCH (n)-[r]->(m)
RETURN n, r, m
LIMIT 50
`;

const defaultNodes: GraphNode[] = [
  { id: '1', label: 'Build #1234', type: 'Build' },
  { id: '2', label: 'Commit abc1234', type: 'Commit' },
  { id: '3', label: 'Branch main', type: 'Branch' },
  { id: '4', label: 'Docker Image v1.0', type: 'Artifact' },
  { id: '5', label: 'Test Suite', type: 'TestSuite' },
  { id: '6', label: 'Deployment Prod', type: 'Deployment' },
];

const defaultEdges: GraphEdge[] = [
  { id: '1', source: '1', target: '2', type: 'BASED_ON' },
  { id: '2', source: '2', target: '3', type: 'IN_BRANCH' },
  { id: '3', source: '1', target: '5', type: 'RUNS' },
  { id: '4', source: '5', target: '4', type: 'PRODUCES' },
  { id: '5', source: '4', target: '6', type: 'DEPLOYED_TO' },
];

const getNodeColor = (type: string): string => {
  const colors: Record<string, string> = {
    Build: '#3b82f6',
    Commit: '#8b5cf6',
    Branch: '#ec4899',
    Artifact: '#f59e0b',
    TestSuite: '#10b981',
    Deployment: '#ef4444',
    Service: '#06b6d4',
  };
  return colors[type] || '#6b7280';
};

export const Neo4jGraph: React.FC<Neo4jGraphProps> = ({
  query = defaultQuery,
  onQueryChange,
  isLoading = false,
  nodes = defaultNodes,
  edges = defaultEdges,
}) => {
  const [localQuery, setLocalQuery] = useState(query);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [stats, setStats] = useState({
    nodeCount: nodes.length,
    edgeCount: edges.length,
    queryTime: 234,
  });

  useEffect(() => {
    setStats({
      nodeCount: nodes.length,
      edgeCount: edges.length,
      queryTime: Math.floor(Math.random() * 500) + 50,
    });
  }, [nodes, edges]);

  const handleQueryExecute = () => {
    onQueryChange?.(localQuery);
  };

  const handleQueryPreset = (preset: string) => {
    setLocalQuery(preset);
    onQueryChange?.(preset);
  };

  return (
    <div className="w-full space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Network className="h-5 w-5" />
                Neo4j Graph Database Explorer
              </CardTitle>
              <CardDescription>Query and visualize relationship data from Neo4j</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Query Editor */}
          <div className="space-y-2">
            <label className="text-sm font-semibold">Cypher Query</label>
            <textarea
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              className="w-full h-24 p-3 border rounded-lg font-mono text-sm bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter your Cypher query..."
            />
          </div>

          {/* Quick Presets */}
          <div className="space-y-2">
            <label className="text-sm font-semibold">Quick Presets</label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  handleQueryPreset(
                    'MATCH (n) RETURN n LIMIT 50'
                  )
                }
              >
                All Nodes
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  handleQueryPreset(
                    'MATCH (n:Build)-[r]->(m) RETURN n, r, m LIMIT 20'
                  )
                }
              >
                Builds
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  handleQueryPreset(
                    'MATCH (n:Deployment)-[r]->(m) RETURN n, r, m LIMIT 20'
                  )
                }
              >
                Deployments
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  handleQueryPreset(
                    'MATCH path=(n)-[*..3]->(m) WHERE n.type="Build" RETURN path LIMIT 10'
                  )
                }
              >
                Build Paths
              </Button>
            </div>
          </div>

          {/* Execute Button */}
          <Button
            onClick={handleQueryExecute}
            disabled={isLoading}
            className="w-full"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Executing...
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4 mr-2" />
                Execute Query
              </>
            )}
          </Button>

          {/* Statistics */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-blue-50 p-3 rounded-lg">
              <p className="text-sm text-gray-600">Nodes</p>
              <p className="text-2xl font-bold text-blue-600">{stats.nodeCount}</p>
            </div>
            <div className="bg-purple-50 p-3 rounded-lg">
              <p className="text-sm text-gray-600">Edges</p>
              <p className="text-2xl font-bold text-purple-600">{stats.edgeCount}</p>
            </div>
            <div className="bg-green-50 p-3 rounded-lg">
              <p className="text-sm text-gray-600">Query Time</p>
              <p className="text-2xl font-bold text-green-600">{stats.queryTime}ms</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Graph Visualization */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Query Results
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Nodes List */}
            <div>
              <h3 className="font-semibold mb-3">Nodes ({nodes.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-64 overflow-y-auto">
                {nodes.map((node) => (
                  <div
                    key={node.id}
                    onClick={() => setSelectedNode(node)}
                    className={`p-3 rounded-lg border cursor-pointer transition ${
                      selectedNode?.id === node.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                    style={{
                      borderLeft: `4px solid ${getNodeColor(node.type)}`,
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: getNodeColor(node.type) }}
                      />
                      <span className="font-mono text-sm">{node.id}</span>
                    </div>
                    <p className="text-sm font-medium mt-1">{node.label}</p>
                    <Badge variant="outline" className="mt-2 text-xs">
                      {node.type}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>

            {/* Relationships List */}
            <div>
              <h3 className="font-semibold mb-3">Relationships ({edges.length})</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {edges.map((edge) => {
                  const sourceNode = nodes.find((n) => n.id === edge.source);
                  const targetNode = nodes.find((n) => n.id === edge.target);

                  return (
                    <div
                      key={edge.id}
                      className="p-3 rounded-lg border border-gray-200 text-sm space-y-1"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-gray-500">
                          {sourceNode?.label}
                        </span>
                        <Badge variant="secondary" className="text-xs">
                          {edge.type}
                        </Badge>
                        <span className="font-mono text-xs text-gray-500">
                          {targetNode?.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Selected Node Details */}
            {selectedNode && (
              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                <h3 className="font-semibold mb-3">Node Details</h3>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-gray-600">ID:</span>
                    <span className="ml-2 font-mono">{selectedNode.id}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Label:</span>
                    <span className="ml-2 font-medium">{selectedNode.label}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Type:</span>
                    <Badge className="ml-2" style={{ backgroundColor: getNodeColor(selectedNode.type) }}>
                      {selectedNode.type}
                    </Badge>
                  </div>
                  {selectedNode.properties && Object.keys(selectedNode.properties).length > 0 && (
                    <div>
                      <span className="text-gray-600 block mb-2">Properties:</span>
                      <div className="pl-4 space-y-1">
                        {Object.entries(selectedNode.properties).map(([key, value]) => (
                          <div key={key} className="font-mono text-xs">
                            <span className="text-blue-600">{key}:</span>
                            <span className="ml-2">{String(value)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Neo4jGraph;
