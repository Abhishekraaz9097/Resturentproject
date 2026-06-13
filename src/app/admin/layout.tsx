import type { ReactNode } from "react";
import { AdminLayoutClient } from "@/components/admin/admin-layout-client";

/**
 * Admin Layout (Server Component)
 * Refactored to a Server Component to allow static metadata and improve SEO.
 * This component acts as a shell, while AdminLayoutClient handles the interactive logic.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}
