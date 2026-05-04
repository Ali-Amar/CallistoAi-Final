import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { UserContextProvider } from "./context/UserContext";
import Landing from "./pages/Landing";
import Dashboard from "./pages/Dashboard";
import Chat from "./pages/Chat";
import Dependencies from "./pages/Dependencies";
import Deployments from "./pages/Deployments";
import Audit from "./pages/Audit";
import UserGuide from "./pages/UserGuide";
import Settings from "./pages/Settings";
import Profile from "./pages/Profile";
import MCPToolkit from "./pages/MCPToolkit";
import Secrets from "./pages/Secrets";
import CredentialsManager from "./pages/CredentialsManager";
import Integrations from "./pages/Integrations";
import ResourcesDashboard from "./pages/ResourcesDashboard";
import ProjectExplorer from "./pages/ProjectExplorer";
import DemoVideo from "./pages/DemoVideo";
import EndToEndDemo from "./pages/EndToEndDemo";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <UserContextProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/landing" element={<Landing />} />
            <Route path="/demoVideo" element={<DemoVideo />} />
            <Route path="/e2e-demo" element={<EndToEndDemo />} />
            <Route
              path="/dashboard"
              element={
                <AppLayout>
                  <Dashboard />
                </AppLayout>
              }
            />
            <Route
              path="/chat"
              element={
                <AppLayout>
                  <Chat />
                </AppLayout>
              }
            />
            <Route
              path="/profile"
              element={
                <AppLayout>
                  <Profile />
                </AppLayout>
              }
            />
            <Route
              path="/dependencies"
              element={
                <AppLayout>
                  <Dependencies />
                </AppLayout>
              }
            />
            <Route
              path="/deployments"
              element={
                <AppLayout>
                  <Deployments />
                </AppLayout>
              }
            />
            <Route
              path="/audit"
              element={
                <AppLayout>
                  <Audit />
                </AppLayout>
              }
            />
            <Route
              path="/guide"
              element={
                <AppLayout>
                  <UserGuide />
                </AppLayout>
              }
            />
            <Route
              path="/settings"
              element={
                <AppLayout>
                  <Settings />
                </AppLayout>
              }
            />
            <Route
              path="/mcp-toolkit"
              element={
                <AppLayout>
                  <MCPToolkit />
                </AppLayout>
              }
            />
            <Route
              path="/secrets"
              element={
                <AppLayout>
                  <Secrets />
                </AppLayout>
              }
            />
            <Route
              path="/credentials"
              element={
                <AppLayout>
                  <CredentialsManager />
                </AppLayout>
              }
            />
            <Route
              path="/integrations"
              element={
                <AppLayout>
                  <Integrations />
                </AppLayout>
              }
            />
            <Route
              path="/resources"
              element={
                <AppLayout>
                  <ResourcesDashboard />
                </AppLayout>
              }
            />
            <Route
              path="/projects"
              element={
                <AppLayout>
                  <ProjectExplorer />
                </AppLayout>
              }
            />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </UserContextProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
