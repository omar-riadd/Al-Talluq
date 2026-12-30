"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Award,
  Briefcase,
  Building2,
  ClipboardList,
  ExternalLink,
  FileText,
  FolderKanban,
  GitBranch,
  History,
  Image as ImageIcon,
  Inbox,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  Settings,
  ShieldCheck,
  Truck,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { setAdminLocaleAction } from "@/lib/admin/actions";
import type { AdminDictionary, AdminLocale } from "@/lib/admin/i18n";
import { authClient } from "@/lib/auth-client";
import type { UserRole } from "@/lib/auth-guard";
import { cn } from "@/lib/utils";

export interface AdminShellProps {
  locale: AdminLocale;
  dict: AdminDictionary;
  user: {
    name: string;
    email: string;
    role: UserRole;
    twoFactorEnabled: boolean;
  };
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

export function AdminShell({ locale, dict, user, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const navItems: NavItem[] = [
    { href: "/admin", label: dict.nav.dashboard, icon: LayoutDashboard },
    { href: "/admin/projects", label: dict.nav.projects, icon: FolderKanban },
    { href: "/admin/services", label: dict.nav.services, icon: Briefcase },
    { href: "/admin/awards", label: dict.nav.awards, icon: Award },
    { href: "/admin/clients", label: dict.nav.clients, icon: Building2 },
    { href: "/admin/gallery", label: dict.nav.gallery, icon: ImageIcon },
    { href: "/admin/content", label: dict.nav.content, icon: FileText },
    { href: "/admin/timeline", label: dict.nav.timeline, icon: History },
    { href: "/admin/org-chart", label: dict.nav.orgChart, icon: GitBranch },
    { href: "/admin/fleet", label: dict.nav.fleet, icon: Truck },
    { href: "/admin/news", label: dict.nav.news, icon: Newspaper },
    { href: "/admin/media", label: dict.nav.media, icon: ImageIcon },
    { href: "/admin/inquiries", label: dict.nav.inquiries, icon: Inbox },
    { href: "/admin/settings", label: dict.nav.settings, icon: Settings },
    { href: "/admin/users", label: dict.nav.users, icon: Users, adminOnly: true },
    { href: "/admin/audit-logs", label: dict.nav.auditLogs, icon: ClipboardList, adminOnly: true },
    { href: "/admin/2fa", label: dict.nav.security2fa, icon: ShieldCheck },
  ];

  const visibleNav = navItems.filter((item) => !item.adminOnly || user.role === "admin");

  const handleLocaleToggle = () => {
    const nextLocale: AdminLocale = locale === "ar" ? "en" : "ar";
    startTransition(async () => {
      await setAdminLocaleAction(nextLocale);
      router.refresh();
    });
  };

  const handleSignOut = async () => {
    await authClient.signOut();
    router.replace("/admin/login");
    router.refresh();
  };

  const renderSidebar = (variant: "desktop" | "mobile") => (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-200 px-5 py-4">
        <p className="text-base font-bold text-slate-900">{dict.brandTitle}</p>
        <p className="text-xs text-slate-500">{dict.brandSubtitle}</p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Admin Navigation">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-slate-900 text-white"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4 space-y-3">
        <div className="rounded-md bg-slate-50 p-3 text-xs">
          <p className="font-semibold text-slate-900 truncate">{user.name}</p>
          <p className="text-slate-500 truncate" dir="ltr">
            {user.email}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge variant={user.role === "admin" ? "default" : "secondary"}>
              {user.role === "admin" ? dict.roles.admin : dict.roles.editor}
            </Badge>
            {user.twoFactorEnabled ? (
              <Badge variant="success">2FA</Badge>
            ) : (
              <Badge variant="warning">No 2FA</Badge>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleLocaleToggle}
            disabled={isPending}
            data-testid={
              variant === "desktop" ? "admin-locale-toggle" : "admin-mobile-locale-toggle"
            }
            className="w-full justify-start"
          >
            <Languages className="h-4 w-4" />
            <span>{dict.nav.toggleLanguage}</span>
          </Button>
          <Button asChild variant="ghost" size="sm" className="w-full justify-start">
            <Link href={locale === "en" ? "/en" : "/ar"} target="_blank">
              <ExternalLink className="h-4 w-4" />
              <span>{dict.nav.viewPublicSite}</span>
            </Link>
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={handleSignOut}
            data-testid={variant === "desktop" ? "admin-logout-btn" : "admin-mobile-logout-btn"}
            className="w-full justify-start"
          >
            <LogOut className="h-4 w-4" />
            <span>{dict.nav.logout}</span>
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-e border-slate-200 bg-white lg:block">
        {renderSidebar("desktop")}
      </aside>

      {/* Mobile Top Bar & Drawer */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <div>
          <p className="text-sm font-bold text-slate-900">{dict.brandTitle}</p>
          <p className="text-xs text-slate-500">{dict.brandSubtitle}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle Menu"
          data-testid="admin-mobile-menu-toggle"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 max-w-[85vw] bg-white shadow-xl">{renderSidebar("mobile")}</div>
          <button
            type="button"
            aria-label="Close Menu"
            className="flex-1 bg-slate-950/50"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      ) : null}

      {/* Main Content */}
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
