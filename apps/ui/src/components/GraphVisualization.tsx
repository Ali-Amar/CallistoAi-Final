import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, ZoomIn, ZoomOut, RotateCcw, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useGraph, type GraphNode, type GraphEdge } from '@/hooks/use-graph';

// Cytoscape library (loaded dynamically)
declare const cytoscape: any;

const nodeColors: Record<string, string> = {
  Service: '#3b82f6',      // blue
  Build: '#10b981',        // green
  Environment: '#f59e0b',  // amber
  Error: '#ef4444',        // red
  Dependency: '#8b5cf6',   // purple
};

interface CytoscapeInstance {
  elements: (els?: any) => any;
  layout: (options: any) => any;
  on: (event: string, handler: Function) => void;
  fit: () => void;
  zoom: (value: number) => void;
  pan: (pos: any) => void;
  center: () => void;
  destroy: () => void;
}

export function GraphVisualization() {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<CytoscapeInstance | null>(null);
  const { graph, isLoading, error, refetch } = useGraph();
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [filterType, setFilterType] = useState<string>('all');

  // Load Cytoscape script dynamically
  useEffect(() => {
    const loadCytoscape = async () => {
      if (typeof window !== 'undefined') {
        // Check if cytoscape is already loaded
        if (!(window as any).cytoscape) {
          const script = document.createElement('script');
          script.src = 'https://unpkg.com/cytoscape@3.28.0/dist/cytoscape.min.js';
          script.async = true;
          script.onload = () => {
            // Load dagre algorithm
            const dagreScript = document.createElement('script');
            dagreScript.src = 'https://unpkg.com/cytoscape-dagre@2.5.0/dist/cytoscape-dagre.js';
            dagreScript.async = true;
            dagreScript.onload = () => {
              // Register dagre after both libraries are loaded
              if ((window as any).cytoscape && (window as any).dagre) {
                (window as any).cytoscape.use((window as any).dagreLayout);
              }
            };
            document.head.appendChild(dagreScript);
          };
          document.head.appendChild(script);
        } else if ((window as any).cytoscape && (window as any).dagre) {
          // If cytoscape is already loaded, just register dagre
          (window as any).cytoscape.use((window as any).dagreLayout);
        }
      }
    };

    loadCytoscape();
  }, []);

  // Initialize Cytoscape when graph data is available
  useEffect(() => {
    if (!graph || graph.nodes.length === 0 || !containerRef.current || !window.cytoscape) return;

    try {
      // Filter nodes and edges based on selected type
      let nodes = graph.nodes;
      let edges = graph.edges;

      if (filterType !== 'all') {
        nodes = nodes.filter(n => n.type === filterType);
        const nodeIds = new Set(nodes.map(n => n.id));
        edges = edges.filter(e => nodeIds.has(e.source) && nodeIds.has(e.target));
      }

      // Skip initialization if no nodes after filtering
      if (nodes.length === 0) {
        return;
      }

      // Create Cytoscape elements
      const elements = [
        ...nodes.map(node => ({
          data: {
            id: node.id,
            label: node.label,
            type: node.type,
          },
        })),
        ...edges.map(edge => ({
          data: {
            id: edge.id,
            source: edge.source,
            target: edge.target,
            label: edge.label,
          },
        })),
      ];

      // Destroy previous instance
      if (cyRef.current) {
        cyRef.current.destroy();
      }

      // Create new Cytoscape instance
      // Use cose layout as fallback since dagre might not load
      const layout = elements.length < 50 ? 'cose' : 'grid';
      
      cyRef.current = window.cytoscape({
        container: containerRef.current,
        elements,
        style: [
          {
            selector: 'node',
            style: {
              'background-color': (ele: any) => nodeColors[ele.data('type')] || '#6b7280',
              'label': 'data(label)',
              'text-valign': 'center',
              'text-halign': 'center',
              'font-size': 12,
              'color': '#ffffff',
              'width': 60,
              'height': 60,
              'border-width': 2,
              'border-color': '#ffffff',
            },
          },
          {
            selector: 'node:selected',
            style: {
              'border-width': 4,
              'border-color': '#fbbf24',
              'width': 80,
              'height': 80,
            },
          },
          {
            selector: 'edge',
            style: {
              'target-arrow-shape': 'triangle',
              'target-arrow-color': '#9ca3af',
              'line-color': '#9ca3af',
              'width': 2,
              'curve-style': 'bezier',
            },
          },
          {
            selector: 'edge:selected',
            style: {
              'line-color': '#60a5fa',
              'target-arrow-color': '#60a5fa',
              'width': 3,
            },
          },
        ],
        layout: {
          name: 'cose',
          rankDir: 'TB',
          spacingFactor: 1.5,
          nodeSep: 50,
          rankSep: 100,
          animate: true,
          animationDuration: 500,
        },
      });

      // Add event listeners
      cyRef.current.on('select', 'node', (evt: any) => {
        const nodeId = evt.target.id();
        const node = graph.nodes.find(n => n.id === nodeId);
        setSelectedNode(node || null);
      });

      cyRef.current.on('unselect', () => {
        setSelectedNode(null);
      });

      // Fit to view
      setTimeout(() => {
        if (cyRef.current) {
          cyRef.current.fit();
        }
      }, 500);
    } catch (err) {
      console.error('Error initializing Cytoscape:', err);
    }
  }, [graph, filterType]);

  const handleZoomIn = () => {
    if (cyRef.current) {
      const zoom = cyRef.current.zoom();
      cyRef.current.zoom(zoom * 1.2);
    }
  };

  const handleZoomOut = () => {
    if (cyRef.current) {
      const zoom = cyRef.current.zoom();
      cyRef.current.zoom(zoom / 1.2);
    }
  };

  const handleFit = () => {
    if (cyRef.current) {
      cyRef.current.fit();
    }
  };

  if (error) {
    return (
      <Card className="border-destructive/50">
        <CardContent className="pt-6">
          <p className="text-destructive">Failed to load graph: {error.message}</p>
          <Button onClick={() => refetch()} className="mt-4">
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Show empty state if no data
  if (!isLoading && graph.nodes.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6 text-center py-12">
          <Network className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground mb-4">No graph data available yet.</p>
          <Button onClick={() => refetch()}>
            Load Graph Data
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="space-y-4"
    >
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Interactive Graph Visualization</CardTitle>
              <CardDescription>
                Neo4j Database Graph • {graph?.metadata.totalNodes || 0} nodes • {graph?.metadata.totalEdges || 0} edges
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RotateCcw className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        </CardHeader>

        {/* Filters */}
        <CardContent className="space-y-4">
          <div className="flex gap-2 flex-wrap">
            <Button
              variant={filterType === 'all' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilterType('all')}
            >
              <Filter className="h-4 w-4 mr-2" />
              All ({graph?.metadata.totalNodes || 0})
            </Button>
            {Object.entries(graph?.metadata.nodeTypes || {}).map(([type, count]) => (
              <Button
                key={type}
                variant={filterType === type ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterType(type)}
              >
                {type} ({count})
              </Button>
            ))}
          </div>

          {/* Graph Container */}
          <div className="relative rounded-lg overflow-hidden border border-primary/20 bg-black/50">
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-10">
                <div className="text-center space-y-2">
                  <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
                  <p className="text-sm text-muted-foreground">Loading graph...</p>
                </div>
              </div>
            )}

            <div
              ref={containerRef}
              style={{ width: '100%', height: '600px' }}
              className="bg-gradient-to-br from-slate-900 to-slate-800"
            />

            {/* Controls */}
            <div className="absolute bottom-4 left-4 flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={handleZoomIn}
                title="Zoom In"
              >
                <ZoomIn className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={handleZoomOut}
                title="Zoom Out"
              >
                <ZoomOut className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={handleFit}
                title="Fit to View"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>

            {/* Legend */}
            <div className="absolute top-4 right-4 bg-black/70 rounded-lg p-3 text-sm space-y-1">
              {Object.entries(nodeColors).map(([type, color]) => (
                <div key={type} className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span>{type}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Node Details Panel */}
          {selectedNode && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="p-4 rounded-lg bg-muted border border-primary/20"
            >
              <h4 className="font-semibold mb-2">Selected Node</h4>
              <div className="space-y-2 text-sm">
                <div>
                  <p className="text-muted-foreground">Type</p>
                  <Badge style={{ backgroundColor: nodeColors[selectedNode.type] }}>
                    {selectedNode.type}
                  </Badge>
                </div>
                <div>
                  <p className="text-muted-foreground">Label</p>
                  <p className="font-mono">{selectedNode.label}</p>
                </div>
                {Object.entries(selectedNode.properties).slice(0, 5).map(([key, value]) => (
                  <div key={key}>
                    <p className="text-muted-foreground">{key}</p>
                    <p className="font-mono text-xs break-all">
                      {typeof value === 'string' ? value : JSON.stringify(value)}
                    </p>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Metadata */}
          {graph && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 rounded-lg bg-muted/50">
              <div>
                <p className="text-sm text-muted-foreground">Total Nodes</p>
                <p className="text-2xl font-bold">{graph.metadata.totalNodes}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Edges</p>
                <p className="text-2xl font-bold">{graph.metadata.totalEdges}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Node Types</p>
                <p className="text-2xl font-bold">{Object.keys(graph.metadata.nodeTypes).length}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Edge Types</p>
                <p className="text-2xl font-bold">{Object.keys(graph.metadata.edgeTypes).length}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
