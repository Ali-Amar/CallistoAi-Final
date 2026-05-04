import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Lock, Plus, Shield, FileUp } from "lucide-react";
import { SecretsPanel } from "@/components/SecretsPanel";
import { SecretsDragDrop } from "@/components/SecretsDragDrop";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function Secrets() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");
  const [localSecretsCount, setLocalSecretsCount] = useState(0);

  useEffect(() => {
    const storedSecrets = localStorage.getItem('callistoSecrets');
    if (storedSecrets) {
      try {
        const parsed = JSON.parse(storedSecrets);
        setLocalSecretsCount(Object.keys(parsed).length);
      } catch {
        setLocalSecretsCount(0);
      }
    }
  }, [activeTab]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20">
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        {/* Hero Section */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary/10 rounded-lg">
                <Lock className="h-8 w-8 text-primary" />
              </div>
              <div>
                <h1 className="text-4xl font-bold">Secrets Manager</h1>
                <p className="text-muted-foreground mt-2">
                  Securely store and manage credentials for your integrations
                </p>
              </div>
            </div>
            <Button onClick={() => navigate("/settings")} variant="outline">
              <Shield className="h-4 w-4 mr-2" />
              Security Settings
            </Button>
          </div>
        </motion.div>

        {/* Main Content */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="space-y-6"
        >
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full max-w-lg grid-cols-3">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="upload">
                <FileUp className="h-4 w-4 mr-2" />
                Quick Upload
              </TabsTrigger>
              <TabsTrigger value="manage">Manage Secrets</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6 mt-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium">Local Secrets</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{localSecretsCount}</div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Stored in browser locally
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium">Active Integrations</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">0</div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Connected services
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium">Security Status</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-600">Secure</div>
                    <p className="text-xs text-muted-foreground mt-1">
                      All credentials encrypted
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>About Secrets Manager</CardTitle>
                  <CardDescription>
                    How to securely manage your credentials
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h3 className="font-semibold mb-2">Secure Storage</h3>
                    <p className="text-sm text-muted-foreground">
                      All credentials are encrypted with AES-256 encryption before being sent to the server.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-semibold mb-2">Supported Integrations</h3>
                    <p className="text-sm text-muted-foreground">
                      GitHub, GitLab, Jira, Jenkins, AWS, Azure, Database, SSH Keys, API Keys, OAuth Tokens, and more.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-semibold mb-2">Access Control</h3>
                    <p className="text-sm text-muted-foreground">
                      Secrets are available only after loading local configuration with your password. Data stays local and encrypted.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="upload" className="mt-6 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileUp className="h-5 w-5" />
                    Quick Secrets Upload
                  </CardTitle>
                  <CardDescription>
                    Drag and drop your configuration files to automatically extract and store secrets
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <SecretsDragDrop
                    onSecretsExtracted={(secrets) => {
                      setLocalSecretsCount((prev) => prev + secrets.length);
                    }}
                  />
                </CardContent>
              </Card>

              <Card className="border-green-500/20 bg-green-500/5">
                <CardHeader>
                  <CardTitle className="text-sm">Supported File Types</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="font-medium">.txt / .env</p>
                      <p className="text-xs text-muted-foreground">Environment files</p>
                    </div>
                    <div>
                      <p className="font-medium">.docx</p>
                      <p className="text-xs text-muted-foreground">Word documents</p>
                    </div>
                    <div>
                      <p className="font-medium">.pdf</p>
                      <p className="text-xs text-muted-foreground">PDF documents</p>
                    </div>
                    <div>
                      <p className="font-medium">.json</p>
                      <p className="text-xs text-muted-foreground">JSON config files</p>
                    </div>
                    <div>
                      <p className="font-medium">.yaml / .yml</p>
                      <p className="text-xs text-muted-foreground">YAML config files</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="manage" className="mt-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Credentials</CardTitle>
                      <CardDescription>
                        Manage all your stored credentials and integrations
                      </CardDescription>
                    </div>
                    <Button size="sm">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Secret
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <SecretsPanel />
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </motion.div>
      </div>
    </div>
  );
}
