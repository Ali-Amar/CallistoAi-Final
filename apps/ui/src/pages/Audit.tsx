import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FileText, Search, Download, Brain, Shield, AlertCircle, CheckCircle } from "lucide-react";
import { useUser } from "@/context/UserContext";
import axios from "axios";
import { format } from "date-fns";

interface Activity {
  id: string;
  userId: string;
  action: string;
  resource: string;
  resourceId: string;
  details?: Record<string, any>;
  ipAddress?: string;
  timestamp: string;
  status: 'success' | 'failure';
}

export default function Audit() {
  const { user } = useUser();
  const [searchQuery, setSearchQuery] = useState("");
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    fetchActivities();
  }, [user]);

  const fetchActivities = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/users/me/activities`, {
        params: {
          limit: 50,
          skip: 0,
        },
      });
      setActivities(response.data.activities);
      setStats(response.data.stats);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load activities';
      setError(message);
      console.error('Error fetching activities:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredActivities = activities.filter((activity) =>
    activity.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
    activity.resource.toLowerCase().includes(searchQuery.toLowerCase()) ||
    activity.resourceId.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleExport = () => {
    const csv = [
      ['Timestamp', 'Action', 'Resource', 'Status', 'IP Address', 'Details'],
      ...activities.map(a => [
        a.timestamp,
        a.action,
        a.resource,
        a.status,
        a.ipAddress || 'N/A',
        JSON.stringify(a.details || {}),
      ]),
    ]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-logs-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  return (
    <div className="min-h-screen bg-gradient-light-bg">
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center justify-between"
        >
          <div className="flex items-center gap-4">
            <motion.div
              className="w-12 h-12 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow"
              whileHover={{ rotate: [0, 5, -5, 0] }}
              transition={{ duration: 0.5 }}
            >
              <Shield className="w-6 h-6 text-white" />
            </motion.div>
            <div>
              <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">
                Audit Trail & Activity Log
              </h1>
              <p className="text-muted-foreground">
                Complete history of all your account activities
              </p>
            </div>
          </div>
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <Button 
              variant="outline" 
              className="gap-2 hover:shadow-lg transition-all"
              onClick={handleExport}
              disabled={activities.length === 0}
            >
              <Download className="h-4 w-4" />
              Export Logs
            </Button>
          </motion.div>
        </motion.div>

        {/* Activity Statistics */}
        {stats && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            <Card className="shadow-colored border-primary/20">
              <CardContent className="pt-6">
                <div className="text-center">
                  <p className="text-3xl font-bold text-primary">{stats.totalActivities}</p>
                  <p className="text-sm text-muted-foreground">Total Activities</p>
                </div>
              </CardContent>
            </Card>
            <Card className="shadow-colored border-green-500/20">
              <CardContent className="pt-6">
                <div className="text-center">
                  <p className="text-3xl font-bold text-green-600">{stats.successCount}</p>
                  <p className="text-sm text-muted-foreground">Successful</p>
                </div>
              </CardContent>
            </Card>
            <Card className="shadow-colored border-red-500/20">
              <CardContent className="pt-6">
                <div className="text-center">
                  <p className="text-3xl font-bold text-red-600">{stats.failureCount}</p>
                  <p className="text-sm text-muted-foreground">Failed</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Error Message */}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card className="border-red-500/50 bg-red-50">
              <CardContent className="pt-6 flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-red-500" />
                <p className="text-red-700">{error}</p>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Search and Filters */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
        >
          <Card className="shadow-lg border-primary/20">
            <CardContent className="pt-6">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by action, resource..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Loading State */}
        {loading && (
          <div className="text-center py-12">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full mx-auto"
            />
            <p className="text-muted-foreground mt-4">Loading activities...</p>
          </div>
        )}

        {/* Audit Log Entries */}
        {!loading && (
          <div className="space-y-4">
            {filteredActivities.length === 0 ? (
              <Card className="shadow-lg border-primary/20">
                <CardContent className="pt-6 text-center py-12">
                  <FileText className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    {activities.length === 0 ? "No activities recorded yet" : "No activities match your search"}
                  </p>
                </CardContent>
              </Card>
            ) : (
              filteredActivities.map((activity, index) => (
                <motion.div
                  key={activity.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.4, delay: 0.3 + index * 0.05 }}
                >
                  <Card className="hover:shadow-colored transition-all duration-300 border-primary/20">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-3 flex-1">
                          <motion.div
                            className="mt-1"
                            whileHover={{ scale: 1.1, rotate: 5 }}
                            transition={{ type: "spring", stiffness: 400 }}
                          >
                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center shadow-glow ${
                              activity.status === 'success'
                                ? 'bg-green-500/20'
                                : 'bg-red-500/20'
                            }`}>
                              {activity.status === 'success' ? (
                                <CheckCircle className="h-5 w-5 text-green-600" />
                              ) : (
                                <AlertCircle className="h-5 w-5 text-red-600" />
                              )}
                            </div>
                          </motion.div>
                          <div className="space-y-1 flex-1">
                            <CardTitle className="text-lg capitalize">{activity.action}</CardTitle>
                            <div className="flex items-center gap-2 flex-wrap">
                              <motion.div
                                whileHover={{ scale: 1.05 }}
                                transition={{ type: "spring", stiffness: 400 }}
                              >
                                <Badge variant="outline" className="hover:bg-primary/10 transition-colors">
                                  {activity.resource}
                                </Badge>
                              </motion.div>
                              <Badge variant="secondary" className="capitalize">
                                {activity.status}
                              </Badge>
                              <span className="text-sm text-muted-foreground">
                                ID: {activity.resourceId.substring(0, 8)}...
                              </span>
                            </div>
                          </div>
                        </div>
                        <span className="text-sm text-muted-foreground whitespace-nowrap ml-4">
                          {format(new Date(activity.timestamp), 'MMM dd, HH:mm')}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <motion.div
                        className="bg-gradient-to-br from-muted/50 to-muted/30 rounded-lg p-4 border border-primary/10"
                        whileHover={{ scale: 1.01 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="space-y-2">
                          {activity.ipAddress && (
                            <div>
                              <p className="text-sm font-medium">IP Address:</p>
                              <p className="text-sm text-muted-foreground font-mono">{activity.ipAddress}</p>
                            </div>
                          )}
                          {activity.details && Object.keys(activity.details).length > 0 && (
                            <div>
                              <p className="text-sm font-medium">Details:</p>
                              <pre className="text-xs text-muted-foreground overflow-auto max-h-24 bg-background/50 p-2 rounded mt-1">
                                {JSON.stringify(activity.details, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
