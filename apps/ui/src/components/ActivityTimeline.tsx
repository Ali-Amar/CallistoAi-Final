/**
 * Activity Timeline Component
 * Displays user activity in a timeline format
 */

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { format } from 'date-fns';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export interface ActivityItem {
  id: string;
  userId: string;
  action: string;
  resource: string;
  resourceId: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  timestamp: string;
  status: 'success' | 'failure';
}

interface ActivityTimelineProps {
  userId?: string;
  limit?: number;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

/**
 * Get action color based on type
 */
function getActionColor(action: string): string {
  if (action.includes('login')) return 'bg-blue-100';
  if (action.includes('build')) return 'bg-purple-100';
  if (action.includes('test')) return 'bg-yellow-100';
  if (action.includes('deploy')) return 'bg-green-100';
  if (action.includes('password')) return 'bg-red-100';
  if (action.includes('upload')) return 'bg-pink-100';
  return 'bg-gray-100';
}

/**
 * Get action icon based on type
 */
function getActionIcon(action: string): string {
  if (action.includes('login')) return '🔐';
  if (action.includes('build')) return '🔨';
  if (action.includes('test')) return '✅';
  if (action.includes('deploy')) return '🚀';
  if (action.includes('password')) return '🔑';
  if (action.includes('upload')) return '📤';
  if (action.includes('created')) return '➕';
  if (action.includes('updated')) return '✏️';
  if (action.includes('deleted')) return '🗑️';
  return '📝';
}

/**
 * Activity Timeline Component
 */
export const ActivityTimeline: React.FC<ActivityTimelineProps> = ({ userId, limit = 20 }) => {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchActivities();
  }, [userId, limit]);

  const fetchActivities = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // This endpoint should be created in the backend
      // For now, show empty state
      setActivities([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activities');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Activity Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500">Loading activities...</p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="border-red-200">
        <CardHeader>
          <CardTitle>Activity Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-red-500">{error}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity Timeline</CardTitle>
        <CardDescription>Your recent activities and actions</CardDescription>
      </CardHeader>
      <CardContent>
        {activities.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-500">No activities yet</p>
          </div>
        ) : (
          <div className="space-y-4">
            {activities.map((activity, index) => (
              <div key={activity.id} className="flex gap-4">
                {/* Timeline line and dot */}
                <div className="flex flex-col items-center">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${getActionColor(activity.action)}`}>
                    {getActionIcon(activity.action)}
                  </div>
                  {index !== activities.length - 1 && (
                    <div className="w-0.5 h-12 bg-gray-300 mt-2" />
                  )}
                </div>

                {/* Activity content */}
                <div className="flex-1 pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-semibold text-sm capitalize">
                      {activity.action.replace(/_/g, ' ')}
                    </h4>
                    <Badge
                      variant={activity.status === 'success' ? 'default' : 'destructive'}
                      className="text-xs"
                    >
                      {activity.status}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    <span className="font-medium">{activity.resource}</span>
                    {activity.resourceId && ` • ${activity.resourceId.substring(0, 8)}`}
                  </p>
                  <div className="flex items-center justify-between mt-2">
                    <time className="text-xs text-gray-500">
                      {format(new Date(activity.timestamp), 'MMM d, yyyy HH:mm:ss')}
                    </time>
                    {activity.ipAddress && (
                      <span className="text-xs text-gray-400">IP: {activity.ipAddress}</span>
                    )}
                  </div>
                  {activity.details && Object.keys(activity.details).length > 0 && (
                    <div className="text-xs text-gray-500 mt-2 bg-gray-50 p-2 rounded">
                      {Object.entries(activity.details).map(([key, value]) => (
                        <div key={key}>
                          <span className="font-medium">{key}:</span> {String(value)}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ActivityTimeline;
