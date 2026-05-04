import React, { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Loader2, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { Button } from '../ui/button';

interface DependencyNode {
  id: string;
  label: string;
  type: 'service' | 'database' | 'queue' | 'cache' | 'api' | 'tool';
  status: 'healthy' | 'warning' | 'critical' | 'unknown';
  version?: string;
}

interface DependencyEdge {
  source: string;
  target: string;
  label?: string;
  type: 'depends' | 'calls' | 'publishes';
}

export interface DependencyGraphProps {
  nodes?: DependencyNode[];
  edges?: DependencyEdge[];
  onNodeClick?: (nodeId: string) => void;
  interactive?: boolean;
  animated?: boolean;
}

const defaultNodes: DependencyNode[] = [
  { id: 'openrouter', label: 'OpenRouter LLM', type: 'api', status: 'healthy', version: 'v1' },
  { id: 'mcp-gateway', label: 'MCP Gateway', type: 'service', status: 'healthy' },
  { id: 'jenkins', label: 'Jenkins', type: 'service', status: 'healthy' },
  { id: 'neo4j', label: 'Neo4j GraphDB', type: 'database', status: 'healthy' },
  { id: 'kafka', label: 'Kafka Queue', type: 'queue', status: 'healthy' },
  { id: 'redis', label: 'Redis Cache', type: 'cache', status: 'healthy' },
  { id: 'docker', label: 'Docker Registry', type: 'service', status: 'healthy' },
  { id: 'github-mcp', label: 'GitHub MCP', type: 'tool', status: 'healthy' },
  { id: 'jenkins-mcp', label: 'Jenkins MCP', type: 'tool', status: 'healthy' },
];

const defaultEdges: DependencyEdge[] = [
  { source: 'openrouter', target: 'mcp-gateway', type: 'calls' },
  { source: 'mcp-gateway', target: 'jenkins-mcp', type: 'calls' },
  { source: 'mcp-gateway', target: 'github-mcp', type: 'calls' },
  { source: 'mcp-gateway', target: 'redis', type: 'calls' },
  { source: 'jenkins', target: 'docker', type: 'publishes' },
  { source: 'jenkins', target: 'kafka', type: 'publishes' },
  { source: 'kafka', target: 'neo4j', type: 'depends' },
  { source: 'jenkins-mcp', target: 'jenkins', type: 'depends' },
];

const getStatusColor = (status: string): string => {
  const colors: Record<string, string> = {
    healthy: '#10b981',
    warning: '#f59e0b',
    critical: '#ef4444',
    unknown: '#6b7280',
  };
  return colors[status] || colors.unknown;
};

const getTypeIcon = (type: string): string => {
  const icons: Record<string, string> = {
    service: '⚙️',
    database: '🗄️',
    queue: '📨',
    cache: '⚡',
    api: '🔌',
    tool: '🛠️',
  };
  return icons[type] || '📦';
};

const getTypeColor = (type: string): string => {
  const colors: Record<string, string> = {
    service: '#3b82f6',
    database: '#8b5cf6',
    queue: '#ec4899',
    cache: '#f59e0b',
    api: '#06b6d4',
    tool: '#10b981',
  };
  return colors[type] || '#6b7280';
};

export const DependencyGraph: React.FC<DependencyGraphProps> = ({
  nodes = defaultNodes,
  edges = defaultEdges,
  onNodeClick,
  interactive = true,
  animated = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const animationRef = useRef<number>();
  const nodePositions = useRef<Map<string, { x: number; y: number }>>(new Map());

  // Calculate positions using force-directed layout
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const width = canvas.width;
    const height = canvas.height;

    // Initialize positions if not already done
    if (nodePositions.current.size === 0) {
      const centerX = width / 2;
      const centerY = height / 2;
      const radius = Math.min(width, height) / 3;

      nodes.forEach((node, index) => {
        const angle = (index / nodes.length) * Math.PI * 2;
        nodePositions.current.set(node.id, {
          x: centerX + radius * Math.cos(angle),
          y: centerY + radius * Math.sin(angle),
        });
      });
    }

    // Simple force-directed simulation
    let iteration = 0;
    const maxIterations = 100;
    const repulsionForce = 150;
    const attractionForce = 0.1;

    const simulate = () => {
      const positions = new Map(nodePositions.current);

      // Repulsion forces
      nodes.forEach((node1) => {
        let fx = 0;
        let fy = 0;

        nodes.forEach((node2) => {
          if (node1.id === node2.id) return;

          const pos1 = positions.get(node1.id)!;
          const pos2 = positions.get(node2.id)!;

          const dx = pos1.x - pos2.x;
          const dy = pos1.y - pos2.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;

          fx += (dx / dist) * repulsionForce;
          fy += (dy / dist) * repulsionForce;
        });

        // Attraction forces
        edges.forEach((edge) => {
          if (edge.source === node1.id) {
            const pos1 = positions.get(node1.id)!;
            const pos2 = positions.get(edge.target)!;

            const dx = pos2.x - pos1.x;
            const dy = pos2.y - pos1.y;

            fx += dx * attractionForce;
            fy += dy * attractionForce;
          }
        });

        const pos = positions.get(node1.id)!;
        pos.x += fx * 0.01;
        pos.y += fy * 0.01;

        // Keep in bounds
        pos.x = Math.max(50, Math.min(width - 50, pos.x));
        pos.y = Math.max(50, Math.min(height - 50, pos.y));
      });

      nodePositions.current = positions;
      iteration++;

      if (iteration < maxIterations) {
        animationRef.current = requestAnimationFrame(simulate);
      }
    };

    simulate();

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [nodes, edges]);

  // Draw graph
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      // Clear canvas
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.translate(panX, panY);
      ctx.scale(zoom, zoom);

      // Draw edges
      edges.forEach((edge) => {
        const sourcePos = nodePositions.current.get(edge.source);
        const targetPos = nodePositions.current.get(edge.target);

        if (!sourcePos || !targetPos) return;

        // Draw line
        ctx.beginPath();
        ctx.moveTo(sourcePos.x, sourcePos.y);
        ctx.lineTo(targetPos.x, targetPos.y);

        const edgeColor: Record<string, string> = {
          depends: '#9ca3af',
          calls: '#3b82f6',
          publishes: '#ef4444',
        };

        ctx.strokeStyle = edgeColor[edge.type] || '#9ca3af';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw arrowhead
        const dx = targetPos.x - sourcePos.x;
        const dy = targetPos.y - sourcePos.y;
        const angle = Math.atan2(dy, dx);
        const arrowSize = 12;

        ctx.beginPath();
        ctx.moveTo(targetPos.x, targetPos.y);
        ctx.lineTo(
          targetPos.x - arrowSize * Math.cos(angle - Math.PI / 6),
          targetPos.y - arrowSize * Math.sin(angle - Math.PI / 6)
        );
        ctx.lineTo(
          targetPos.x - arrowSize * Math.cos(angle + Math.PI / 6),
          targetPos.y - arrowSize * Math.sin(angle + Math.PI / 6)
        );
        ctx.fillStyle = edgeColor[edge.type] || '#9ca3af';
        ctx.fill();
      });

      // Draw nodes
      nodes.forEach((node) => {
        const pos = nodePositions.current.get(node.id);
        if (!pos) return;

        const isHovered = hoveredNode === node.id;
        const nodeRadius = isHovered ? 45 : 35;

        // Draw node circle
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, nodeRadius, 0, Math.PI * 2);
        ctx.fillStyle = getTypeColor(node.type);
        ctx.fill();

        // Draw status indicator
        ctx.beginPath();
        ctx.arc(pos.x + nodeRadius - 8, pos.y - nodeRadius + 8, 8, 0, Math.PI * 2);
        ctx.fillStyle = getStatusColor(node.status);
        ctx.fill();

        // Draw border
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, nodeRadius, 0, Math.PI * 2);
        ctx.strokeStyle = isHovered ? '#000' : '#e5e7eb';
        ctx.lineWidth = isHovered ? 3 : 2;
        ctx.stroke();

        // Draw label
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(node.label, pos.x, pos.y + 5);
      });

      ctx.restore();
    };

    draw();
  }, [nodes, edges, hoveredNode, zoom, panX, panY]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!interactive) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left - panX) / zoom;
    const y = (e.clientY - rect.top - panY) / zoom;

    // Check if clicked on a node
    nodes.forEach((node) => {
      const pos = nodePositions.current.get(node.id);
      if (!pos) return;

      const dist = Math.sqrt((x - pos.x) ** 2 + (y - pos.y) ** 2);
      if (dist < 35) {
        onNodeClick?.(node.id);
      }
    });
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!interactive) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    if (isDragging) {
      setPanX(panX + (e.clientX - dragStart.x));
      setPanY(panY + (e.clientY - dragStart.y));
      setDragStart({ x: e.clientX, y: e.clientY });
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left - panX) / zoom;
    const y = (e.clientY - rect.top - panY) / zoom;

    let foundNode = null;
    nodes.forEach((node) => {
      const pos = nodePositions.current.get(node.id);
      if (!pos) return;

      const dist = Math.sqrt((x - pos.x) ** 2 + (y - pos.y) ** 2);
      if (dist < 35) {
        foundNode = node.id;
      }
    });

    setHoveredNode(foundNode);
    if (foundNode) {
      canvas.style.cursor = 'pointer';
    } else {
      canvas.style.cursor = 'grab';
    }
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!interactive) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleCanvasMouseUp = () => {
    setIsDragging(false);
  };

  const handleCanvasMouseLeave = () => {
    setIsDragging(false);
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>System Dependency Graph</CardTitle>
            <CardDescription>
              Real-time visualization of CallistoAI services and their dependencies
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setZoom(Math.max(0.5, zoom - 0.2))}
            >
              <ZoomOut className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setZoom(Math.min(3, zoom + 0.2))}
            >
              <ZoomIn className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setZoom(1);
                setPanX(0);
                setPanY(0);
              }}
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <canvas
            ref={canvasRef}
            width={800}
            height={600}
            onClick={handleCanvasClick}
            onMouseMove={handleCanvasMouseMove}
            onMouseDown={handleCanvasMouseDown}
            onMouseUp={handleCanvasMouseUp}
            onMouseLeave={handleCanvasMouseLeave}
            className="w-full border rounded-lg bg-white cursor-grab active:cursor-grabbing"
          />
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: getTypeColor('service') }} />
              <span className="text-sm">Service</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: getTypeColor('database') }} />
              <span className="text-sm">Database</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: getTypeColor('queue') }} />
              <span className="text-sm">Queue</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: getTypeColor('cache') }} />
              <span className="text-sm">Cache</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: getTypeColor('api') }} />
              <span className="text-sm">API</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-sm">
            <div className="flex items-center gap-2">
              <div
                className="h-1"
                style={{ width: '20px', backgroundColor: '#3b82f6' }}
              />
              <span>Calls</span>
            </div>
            <div className="flex items-center gap-2">
              <div
                className="h-1"
                style={{ width: '20px', backgroundColor: '#ef4444' }}
              />
              <span>Publishes</span>
            </div>
            <div className="flex items-center gap-2">
              <div
                className="h-1"
                style={{ width: '20px', backgroundColor: '#9ca3af' }}
              />
              <span>Depends</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default DependencyGraph;
