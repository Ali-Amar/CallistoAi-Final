import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  GitBranch,
  Activity,
  FileText,
  Settings,
  BookOpen,
  Zap,
  Lock,
  MessageSquare,
  Plug,
  Monitor,
  FolderTree,
} from "lucide-react";
import logo from "@/assets/logo.png";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

const navItems = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Chat", url: "/chat", icon: MessageSquare },
  { title: "Dependencies", url: "/dependencies", icon: GitBranch },
  { title: "Deployments", url: "/deployments", icon: Activity },
  { title: "Integrations", url: "/integrations", icon: Plug },
  { title: "Resources", url: "/resources", icon: Monitor },
  { title: "Projects", url: "/projects", icon: FolderTree },
  { title: "Audit Logs", url: "/audit", icon: FileText },
  { title: "Secrets", url: "/secrets", icon: Lock },
  { title: "MCP Toolkit", url: "/mcp-toolkit", icon: Zap },
  { title: "User Guide", url: "/guide", icon: BookOpen },
  { title: "Settings", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const location = useLocation();
  const currentPath = location.pathname;

  const isActive = (path: string) => currentPath === path;

  return (
    <Sidebar className="border-r border-border">
      <SidebarContent>
        <div className="px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 flex items-center justify-center">
              <img src={logo} alt="Callisto AI Logo" className="w-full h-full object-contain" />
            </div>
            {state === "expanded" && (
              <div>
                <h1 className="text-lg font-bold bg-gradient-primary bg-clip-text text-transparent">
                  Callisto AI
                </h1>
                <p className="text-xs text-muted-foreground">CI/CD Automation</p>
              </div>
            )}
          </div>
        </div>

        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={isActive(item.url)}>
                    <NavLink to={item.url}>
                      <item.icon className="w-4 h-4" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
