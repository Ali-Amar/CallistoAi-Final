import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Settings2, Github, Key, Bell, Sliders, AlertCircle, CheckCircle } from "lucide-react";
import { useUser } from "@/context/UserContext";
import { PreferencesPanel } from "@/components/PreferencesPanel";
import { APIKeysPanel } from "@/components/APIKeysPanel";

export default function Settings() {
  const navigate = useNavigate();
  const { user, isLoading, updateProfile, error: userError } = useUser();
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
  });

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name,
        email: user.email,
      });
    }
  }, [user]);

  const handleSaveSettings = async () => {
    try {
      setIsSaving(true);
      setSaveMessage(null);
      await updateProfile(formData);
      setSaveMessage({ type: 'success', text: 'Settings saved successfully' });
      setTimeout(() => setSaveMessage(null), 3000);
    } catch (err) {
      setSaveMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save settings'
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-light-bg p-6 flex items-center justify-center">
        <Card>
          <CardContent className="pt-6">
            <p>Loading settings...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-light-bg p-6 flex items-center justify-center">
        <Card>
          <CardContent className="pt-6 space-y-4 text-center">
            <p>Configuration is locked. Load configuration from the dashboard to edit settings.</p>
            <Button onClick={() => navigate('/dashboard')}>Go To Dashboard</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-dark-bg">
      <div className="p-6 space-y-6 max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center gap-4"
        >
          <motion.div
            className="w-12 h-12 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow"
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          >
            <Sliders className="w-6 h-6 text-white" />
          </motion.div>
          <div>
            <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">
              Settings
            </h1>
            <p className="text-muted-foreground">
              Manage your account and integration settings
            </p>
          </div>
        </motion.div>

        {/* Success/Error Messages */}
        {saveMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <Card
              className={
                saveMessage.type === 'success'
                  ? 'border-green-500/50 bg-green-50'
                  : 'border-red-500/50 bg-red-50'
              }
            >
              <CardContent className="pt-6 flex items-center gap-2">
                {saveMessage.type === 'success' ? (
                  <CheckCircle className="h-5 w-5 text-green-500" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-red-500" />
                )}
                <p className={saveMessage.type === 'success' ? 'text-green-700' : 'text-red-700'}>
                  {saveMessage.text}
                </p>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Account Settings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <Card className="shadow-colored border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <motion.div
                  whileHover={{ rotate: 180 }}
                  transition={{ duration: 0.3 }}
                >
                  <Settings2 className="h-5 w-5 text-primary" />
                </motion.div>
                Account Settings
              </CardTitle>
              <CardDescription>Update your account information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="John Doe"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="john@company.com"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                <div className="flex items-center gap-2">
                  <Input id="role" value={user.role} disabled className="flex-1" />
                  <Badge variant="outline" className="capitalize">
                    {user.role}
                  </Badge>
                </div>
              </div>
              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <Button
                  onClick={handleSaveSettings}
                  disabled={isSaving}
                  className="bg-gradient-primary shadow-glow"
                >
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </Button>
              </motion.div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Integrations */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
        >
          <Card className="shadow-colored border-accent/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <motion.div
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  <Github className="h-5 w-5 text-primary" />
                </motion.div>
                Integrations
              </CardTitle>
              <CardDescription>Connect your tools and services</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <motion.div
                className="flex items-center justify-between p-4 border-2 rounded-lg border-primary/20 bg-gradient-to-r from-primary/5 to-transparent"
                whileHover={{ scale: 1.02, borderColor: "hsl(var(--primary) / 0.4)" }}
                transition={{ duration: 0.2 }}
              >
                <div className="flex items-center gap-3">
                  <motion.div
                    whileHover={{ rotate: 360 }}
                    transition={{ duration: 0.5 }}
                  >
                    <Github className="h-8 w-8" />
                  </motion.div>
                  <div>
                    <p className="font-medium">GitHub</p>
                    <p className="text-sm text-muted-foreground">Connect your GitHub account</p>
                  </div>
                </div>
                <motion.div
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Button variant="outline" className="hover:shadow-lg transition-all">
                    Configure
                  </Button>
                </motion.div>
              </motion.div>
              <motion.div
                className="flex items-center justify-between p-4 border-2 rounded-lg border-accent/20 bg-gradient-to-r from-accent/5 to-transparent"
                whileHover={{ scale: 1.02, borderColor: "hsl(var(--accent) / 0.4)" }}
                transition={{ duration: 0.2 }}
              >
                <div className="flex items-center gap-3">
                  <motion.div
                    whileHover={{ rotate: 360 }}
                    transition={{ duration: 0.5 }}
                  >
                    <Key className="h-8 w-8" />
                  </motion.div>
                  <div>
                    <p className="font-medium">API Keys</p>
                    <p className="text-sm text-muted-foreground">Manage authentication tokens</p>
                  </div>
                </div>
                <motion.div
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Button
                    variant="outline"
                    className="hover:shadow-lg transition-all"
                    onClick={() => {
                      const apiKeysSection = document.getElementById('api-keys');
                      apiKeysSection?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    Manage
                  </Button>
                </motion.div>
              </motion.div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Preferences */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3 }}
        >
          <Card className="shadow-colored border-secondary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <motion.div
                  animate={{ rotate: [0, -20, 20, 0] }}
                  transition={{ duration: 3, repeat: Infinity }}
                >
                  <Bell className="h-5 w-5 text-secondary" />
                </motion.div>
                User Preferences
              </CardTitle>
              <CardDescription>Customize your experience</CardDescription>
            </CardHeader>
            <CardContent>
              <PreferencesPanel />
            </CardContent>
          </Card>
        </motion.div>

        {/* API Keys */}
        <motion.div
          id="api-keys"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.4 }}
        >
          <Card className="shadow-colored border-destructive/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <motion.div
                  whileHover={{ rotate: 180 }}
                  transition={{ duration: 0.3 }}
                >
                  <Key className="h-5 w-5 text-destructive" />
                </motion.div>
                API Keys & Credentials
              </CardTitle>
              <CardDescription>Generate and manage authentication tokens</CardDescription>
            </CardHeader>
            <CardContent>
              <APIKeysPanel />
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
