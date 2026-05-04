import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plug, RefreshCw, ExternalLink, Loader2, AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useIntegrations } from '@/hooks/use-integrations';

const providerTone: Record<string, string> = {
  gcp: 'text-sky-400 border-sky-400/30 bg-sky-500/10',
  aws: 'text-orange-400 border-orange-400/30 bg-orange-500/10',
  azure: 'text-cyan-400 border-cyan-400/30 bg-cyan-500/10',
};

const statusTone: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  active: 'default',
  processing: 'outline',
  inactive: 'secondary',
  error: 'destructive',
};

export function IntegrationsSidebar() {
  const { integrations, loading, error, fetchIntegrations } = useIntegrations({ autoFetch: true, limit: 25 });

  const grouped = useMemo(() => {
    return integrations.slice(0, 20);
  }, [integrations]);

  return (
    <div className="h-full min-h-0 flex flex-col">
      <div className="px-3 py-3 border-b border-border/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Plug className="h-4 w-4 text-primary" />
          <div>
            <p className="text-sm font-semibold">Integrations</p>
            <p className="text-[11px] text-muted-foreground">Connected providers and docs adapters</p>
          </div>
        </div>
        <Button
          size="icon"
          variant="outline"
          className="h-7 w-7"
          onClick={() => fetchIntegrations()}
          disabled={loading}
        >
          {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
        </Button>
      </div>

      {error && (
        <div className="px-3 py-2 border-b border-border/70 bg-destructive/10 text-[11px] text-destructive flex items-center gap-2">
          <AlertTriangle className="h-3 w-3" />
          <span>{error}</span>
        </div>
      )}

      <ScrollArea className="flex-1 min-h-0">
        <div className="p-3 space-y-2">
          {grouped.length === 0 && !loading && (
            <div className="rounded-md border border-dashed border-border/80 p-3 text-xs text-muted-foreground">
              No integrations found. Create one from the integrations page.
            </div>
          )}

          {grouped.map((integration) => (
            <motion.div
              key={integration.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium truncate" title={integration.name}>
                  {integration.name}
                </p>
                <Badge variant={statusTone[integration.status] || 'secondary'} className="text-[10px]">
                  {integration.status}
                </Badge>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2">
                <Badge
                  variant="outline"
                  className={`text-[10px] ${providerTone[integration.provider] || 'text-muted-foreground border-border/70 bg-background/60'}`}
                >
                  {integration.provider.toUpperCase()}
                </Badge>
                <span className="text-[10px] text-muted-foreground truncate">{integration.type}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </ScrollArea>

      <div className="px-3 py-2 border-t border-border/70">
        <Button asChild size="sm" variant="secondary" className="w-full">
          <Link to="/integrations" className="flex items-center gap-2">
            Manage Integrations
            <ExternalLink className="h-3 w-3" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
