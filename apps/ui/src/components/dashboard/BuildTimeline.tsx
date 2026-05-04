import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Zap,
  GitBranch,
  Package,
  Flame,
  Send,
} from 'lucide-react';

export interface BuildTimelineEvent {
  id: string;
  timestamp: Date;
  title: string;
  description?: string;
  status: 'success' | 'pending' | 'failed' | 'warning';
  duration?: number;
  details?: {
    branch?: string;
    commit?: string;
    author?: string;
    size?: string;
  };
}

export interface BuildTimelineProps {
  events?: BuildTimelineEvent[];
  isLoading?: boolean;
  buildId?: string;
}

const getEventIcon = (title: string) => {
  const iconMap: Record<string, React.ReactNode> = {
    'Build Triggered': <GitBranch className="h-5 w-5" />,
    'Build Started': <Zap className="h-5 w-5" />,
    'Tests Running': <Clock className="h-5 w-5" />,
    'Building Image': <Package className="h-5 w-5" />,
    'Pushing Image': <Send className="h-5 w-5" />,
    'Build Completed': <CheckCircle2 className="h-5 w-5" />,
    'Deployment': <Flame className="h-5 w-5" />,
  };

  for (const [key, icon] of Object.entries(iconMap)) {
    if (title.includes(key)) return icon;
  }

  return <Clock className="h-5 w-5" />;
};

const getStatusColor = (status: string): string => {
  const colors: Record<string, string> = {
    success: 'bg-green-100 text-green-800',
    pending: 'bg-blue-100 text-blue-800',
    failed: 'bg-red-100 text-red-800',
    warning: 'bg-yellow-100 text-yellow-800',
  };
  return colors[status] || colors.pending;
};

const getStatusBgColor = (status: string): string => {
  const colors: Record<string, string> = {
    success: 'bg-green-500',
    pending: 'bg-blue-500',
    failed: 'bg-red-500',
    warning: 'bg-yellow-500',
  };
  return colors[status] || colors.pending;
};

const defaultEvents: BuildTimelineEvent[] = [
  {
    id: '1',
    timestamp: new Date(Date.now() - 10 * 60000),
    title: 'Build Triggered',
    description: 'Build started by push to main branch',
    status: 'success',
    details: {
      branch: 'main',
      commit: 'abc1234',
      author: 'developer@callisto.ai',
    },
  },
  {
    id: '2',
    timestamp: new Date(Date.now() - 8 * 60000),
    title: 'Build Started',
    description: 'Jenkins executor allocated and build environment prepared',
    status: 'success',
    duration: 120,
  },
  {
    id: '3',
    timestamp: new Date(Date.now() - 6 * 60000),
    title: 'Tests Running',
    description: 'Running 150+ unit tests and integration tests',
    status: 'success',
    duration: 180,
    details: {
      size: '1.2 MB',
    },
  },
  {
    id: '4',
    timestamp: new Date(Date.now() - 3 * 60000),
    title: 'Building Image',
    description: 'Creating Docker image with optimized layers',
    status: 'success',
    duration: 240,
    details: {
      size: '256 MB',
    },
  },
  {
    id: '5',
    timestamp: new Date(Date.now() - 30000),
    title: 'Pushing Image',
    description: 'Pushing to Docker registry',
    status: 'success',
    duration: 90,
  },
  {
    id: '6',
    timestamp: new Date(),
    title: 'Build Completed',
    description: 'Build finished successfully and deployed',
    status: 'success',
  },
];

export const BuildTimeline: React.FC<BuildTimelineProps> = ({
  events = defaultEvents,
  isLoading = false,
  buildId,
}) => {
  const sortedEvents = [...events].sort(
    (a, b) => a.timestamp.getTime() - b.timestamp.getTime()
  );

  const totalDuration = sortedEvents.reduce((sum, event) => sum + (event.duration || 0), 0);
  const failedCount = sortedEvents.filter((e) => e.status === 'failed').length;
  const successCount = sortedEvents.filter((e) => e.status === 'success').length;

  const formatTime = (date: Date): string => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const formatDuration = (seconds: number): string => {
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}m ${secs}s`;
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Build Timeline</CardTitle>
            <CardDescription>
              {buildId ? `Build #${buildId} progress timeline` : 'Real-time build execution timeline'}
            </CardDescription>
          </div>
          <div className="flex gap-4 text-sm">
            <div>
              <span className="text-gray-500">Total Duration:</span>
              <span className="ml-2 font-semibold">{formatDuration(totalDuration)}</span>
            </div>
            <div>
              <span className="text-gray-500">Success:</span>
              <span className="ml-2 font-semibold text-green-600">{successCount}</span>
            </div>
            {failedCount > 0 && (
              <div>
                <span className="text-gray-500">Failed:</span>
                <span className="ml-2 font-semibold text-red-600">{failedCount}</span>
              </div>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {/* Timeline */}
          <div className="relative space-y-8">
            {sortedEvents.map((event, index) => {
              const isLast = index === sortedEvents.length - 1;

              return (
                <div key={event.id} className="relative pl-12">
                  {/* Timeline line */}
                  {!isLast && (
                    <div
                      className="absolute left-4 top-8 h-8 w-0.5 bg-gradient-to-b from-gray-300 to-gray-200"
                    />
                  )}

                  {/* Timeline dot */}
                  <div
                    className={`absolute left-0 top-1.5 h-9 w-9 rounded-full border-4 border-white flex items-center justify-center ${getStatusBgColor(
                      event.status
                    )}`}
                  >
                    {event.status === 'success' && (
                      <CheckCircle2 className="h-5 w-5 text-white" />
                    )}
                    {event.status === 'pending' && (
                      <Clock className="h-5 w-5 text-white animate-spin" />
                    )}
                    {event.status === 'failed' && (
                      <AlertCircle className="h-5 w-5 text-white" />
                    )}
                    {event.status === 'warning' && (
                      <AlertCircle className="h-5 w-5 text-white" />
                    )}
                  </div>

                  {/* Event content */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <h3 className="font-semibold text-lg">{event.title}</h3>
                      <Badge className={getStatusColor(event.status)}>
                        {event.status === 'success' && 'Completed'}
                        {event.status === 'pending' && 'In Progress'}
                        {event.status === 'failed' && 'Failed'}
                        {event.status === 'warning' && 'Warning'}
                      </Badge>
                      {event.duration && (
                        <span className="text-sm text-gray-500 ml-auto">
                          {formatDuration(event.duration)}
                        </span>
                      )}
                    </div>

                    {event.description && (
                      <p className="text-sm text-gray-600">{event.description}</p>
                    )}

                    {/* Event details */}
                    {event.details && (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
                        {event.details.branch && (
                          <div className="bg-blue-50 p-2 rounded text-sm">
                            <span className="text-gray-500">Branch:</span>
                            <span className="ml-1 font-mono text-blue-700">
                              {event.details.branch}
                            </span>
                          </div>
                        )}
                        {event.details.commit && (
                          <div className="bg-purple-50 p-2 rounded text-sm">
                            <span className="text-gray-500">Commit:</span>
                            <span className="ml-1 font-mono text-purple-700">
                              {event.details.commit.substring(0, 7)}
                            </span>
                          </div>
                        )}
                        {event.details.author && (
                          <div className="bg-green-50 p-2 rounded text-sm">
                            <span className="text-gray-500">Author:</span>
                            <span className="ml-1 text-green-700">
                              {event.details.author}
                            </span>
                          </div>
                        )}
                        {event.details.size && (
                          <div className="bg-orange-50 p-2 rounded text-sm">
                            <span className="text-gray-500">Size:</span>
                            <span className="ml-1 font-mono text-orange-700">
                              {event.details.size}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Timestamp */}
                    <p className="text-xs text-gray-400 mt-2">
                      {formatTime(event.timestamp)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Empty state */}
          {sortedEvents.length === 0 && (
            <div className="text-center py-8">
              <Clock className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No events recorded yet</p>
            </div>
          )}

          {/* Loading indicator */}
          {isLoading && (
            <div className="flex items-center justify-center gap-2 py-4">
              <div className="animate-spin">
                <Clock className="h-5 w-5 text-blue-500" />
              </div>
              <p className="text-sm text-gray-500">Build in progress...</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default BuildTimeline;
