"use client";

import type { ReactNode } from "react";
import { useEffect, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/components/providers";
import * as SidebarUI from "@/components/ui/sidebar";
import { LogOut, LayoutDashboard, Utensils, ClipboardList, ListOrdered, LineChart, Settings, ShieldCheck, Loader2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/firebase/auth";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";

/**
 * Client-side wrapper for the Admin Layout.
 * Handles authentication redirection, logout logic, and Sidebar state.
 */
export function AdminLayoutClient({ children }: { children: ReactNode }) {
  const { user, loading, isAdmin } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();
  
  const isLoginPage = pathname === "/admin/login";

  // Protection logic: If not admin and not on login page, kick to login.
  useEffect(() => {
    if (loading) return;
    if (!isAdmin && !isLoginPage) {
      router.replace("/admin/login");
    }
    if (isAdmin && isLoginPage) {
      router.replace("/admin/dashboard");
    }
  }, [loading, isAdmin, isLoginPage, router]);

  const handleLogout = useCallback(async () => {
    try {
      await logout();
      toast({ title: "Logged Out" });
      router.push("/admin/login");
    } catch (error) {
      toast({ title: "Logout Failed", variant: "destructive" });
    }
  }, [router, toast]);

  if (loading && !isLoginPage) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  
  // Login page has its own centered layout, skip the sidebar.
  if (isLoginPage) return <>{children}</>;

  // Prevent flash of content for unauthenticated users
  if (!loading && !isAdmin) return null;

  return (
    <SidebarUI.SidebarProvider defaultOpen>
      <SidebarUI.Sidebar collapsible="icon" variant="sidebar" side="left">
        <SidebarUI.SidebarHeader className="p-4 items-center justify-center">
           <div className="flex items-center gap-2">
             <Utensils className="w-8 h-8 text-primary" />
             <h1 className="text-2xl font-semibold text-primary group-data-[collapsible=icon]:hidden">TableServe</h1>
           </div>
        </SidebarUI.SidebarHeader>
        <SidebarUI.SidebarContent>
          <SidebarUI.SidebarMenu>
            {[
              { href: "/admin/dashboard", icon: LayoutDashboard, label: "Dashboard" },
              { href: "/admin/menu", icon: ClipboardList, label: "Menu" },
              { href: "/admin/orders", icon: ListOrdered, label: "Orders" },
              { href: "/admin/analytics", icon: LineChart, label: "Analytics" },
              { href: "/admin/utilities", icon: Settings, label: "Utilities" },
            ].map((item) => (
              <SidebarUI.SidebarMenuItem key={item.href}>
                <Link href={item.href} className={cn(SidebarUI.sidebarMenuButtonVariants())} data-active={pathname === item.href}>
                  <item.icon />
                  <span>{item.label}</span>
                </Link>
              </SidebarUI.SidebarMenuItem>
            ))}
            {user?.role === 'superadmin' && (
              <SidebarUI.SidebarMenuItem>
                <Link href="/super-admin/dashboard" className={cn(SidebarUI.sidebarMenuButtonVariants())} data-active={pathname.startsWith('/super-admin')}>
                  <ShieldCheck className="text-amber-500" />
                  <span>Super Admin</span>
                </Link>
              </SidebarUI.SidebarMenuItem>
            )}
          </SidebarUI.SidebarMenu>
        </SidebarUI.SidebarContent>
        <SidebarUI.SidebarFooter>
           <Button variant="ghost" onClick={handleLogout} className="w-full justify-start md:group-data-[collapsible=icon]:justify-center">
            <LogOut className="h-5 w-5" />
            <span className="md:group-data-[collapsible=icon]:hidden ml-2">Logout</span>
          </Button>
        </SidebarUI.SidebarFooter>
      </SidebarUI.Sidebar>
      <SidebarUI.SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-background/80 backdrop-blur-sm px-6">
          <SidebarUI.SidebarTrigger />
        </header>
        <main className="flex-1 p-4 md:p-8">
          {children}
        </main>
      </SidebarUI.SidebarInset>
    </SidebarUI.SidebarProvider>
  );
}
