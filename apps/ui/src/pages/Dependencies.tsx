import { motion } from "framer-motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GitBranch, Database, Zap, Network, AlertCircle, Loader2 } from "lucide-react";
import { useDependencies, useCircularDependencies } from "@/hooks/use-dependencies";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { GraphVisualization } from "@/components/GraphVisualization";

export default function Dependencies() {
  const { data: dependencyData, isLoading, error } = useDependencies();
  const { data: circularData } = useCircularDependencies();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-light-bg">
        <div className="text-center space-y-4">
          <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto" />
          <p className="text-lg font-medium">Loading dependency graph...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-light-bg p-6">
        <Alert variant="destructive" className="max-w-2xl">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Failed to load dependencies. Make sure Neo4j is running and the API is connected.
            <br />
            <span className="text-sm">Error: {error instanceof Error ? error.message : 'Unknown error'}</span>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const services = dependencyData?.services || [];
  const dependencies = dependencyData?.dependencies || [];
  const circularDeps = circularData?.cycles || [];

  // Compute dependencies and dependents for each service
  const servicesWithRelations = services.map(service => {
    const serviceDependencies = dependencies
      .filter(dep => dep.from === service.name)
      .map(dep => dep.to);
    
    const serviceDependents = dependencies
      .filter(dep => dep.to === service.name)
      .map(dep => dep.from);

    return {
      ...service,
      dependencies: serviceDependencies,
      dependents: serviceDependents,
    };
  });

  return (
    <div className="min-h-screen bg-gradient-dark-bg">
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="flex items-center gap-4 mb-2">
            <motion.div
              className="w-12 h-12 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow"
              animate={{ rotate: [0, 360] }}
              transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            >
              <Network className="w-6 h-6 text-white" />
            </motion.div>
            <div>
              <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">
                Dependency Graph
              </h1>
              <p className="text-muted-foreground">
                Visualize and manage service dependencies powered by Neo4j
              </p>
            </div>
          </div>
        </motion.div>

        {/* Circular Dependency Warning */}
        {circularDeps.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
          >
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Warning:</strong> {circularDeps.length} circular {circularDeps.length === 1 ? 'dependency' : 'dependencies'} detected!
                <ul className="mt-2 ml-4 list-disc">
                  {circularDeps.slice(0, 3).map((cycle, idx) => (
                    <li key={idx} className="text-sm">
                      {cycle.join(' → ')}
                    </li>
                  ))}
                  {circularDeps.length > 3 && (
                    <li className="text-sm italic">...and {circularDeps.length - 3} more</li>
                  )}
                </ul>
              </AlertDescription>
            </Alert>
          </motion.div>
        )}

        {/* Statistics */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-4 gap-4"
        >
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-3xl font-bold text-primary">{services.length}</p>
                <p className="text-sm text-muted-foreground mt-1">Total Services</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-3xl font-bold text-accent">{dependencies.length}</p>
                <p className="text-sm text-muted-foreground mt-1">Dependencies</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-3xl font-bold text-success">
                  {services.filter(s => s.status === 'healthy').length}
                </p>
                <p className="text-sm text-muted-foreground mt-1">Healthy Services</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className={`text-3xl font-bold ${circularDeps.length > 0 ? 'text-destructive' : 'text-success'}`}>
                  {circularDeps.length}
                </p>
                <p className="text-sm text-muted-foreground mt-1">Circular Dependencies</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Neo4j Graph Visualization */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <GraphVisualization />
        </motion.div>

        {/* Service Details */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {servicesWithRelations.map((service, index) => (
            <motion.div
              key={service.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2 + index * 0.1 }}
            >
              <Card className="hover:shadow-colored transition-all duration-300 border-primary/20 h-full">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <motion.div
                        whileHover={{ rotate: 360 }}
                        transition={{ duration: 0.5 }}
                      >
                        <Database className="h-5 w-5 text-primary" />
                      </motion.div>
                      {service.name}
                    </CardTitle>
                    <motion.div
                      whileHover={{ scale: 1.1 }}
                      transition={{ type: "spring", stiffness: 400 }}
                    >
                      <Badge 
                        variant={service.status === "healthy" ? "default" : "destructive"}
                        className="bg-success text-success-foreground"
                      >
                        {service.status}
                      </Badge>
                    </motion.div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.3 + index * 0.1 }}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <Database className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium">Dependencies</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {service.dependencies.map((dep) => (
                        <motion.div
                          key={dep}
                          whileHover={{ scale: 1.05 }}
                          transition={{ type: "spring", stiffness: 400 }}
                        >
                          <Badge variant="outline" className="text-xs hover:bg-primary/10 transition-colors">
                            {dep}
                          </Badge>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.4 + index * 0.1 }}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <Zap className="h-4 w-4 text-accent" />
                      <span className="text-sm font-medium">Dependents</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {service.dependents.map((dep) => (
                        <motion.div
                          key={dep}
                          whileHover={{ scale: 1.05 }}
                          transition={{ type: "spring", stiffness: 400 }}
                        >
                          <Badge variant="outline" className="text-xs hover:bg-accent/10 transition-colors">
                            {dep}
                          </Badge>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
