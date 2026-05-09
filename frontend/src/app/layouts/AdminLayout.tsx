"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LayoutDashboard, Calendar, CreditCard, Users, Scissors, Package, Tag, BarChart3, Menu, X, UserRoundCog, LogOut } from "lucide-react";
import { api, clearAuthSession, getAuthSession, onSessionChange, User as AuthUser } from "@/src/lib/api";

const navItems = [
  { path: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { path: "/admin/bookings", label: "Bookings", icon: Calendar },
  { path: "/admin/pos", label: "POS", icon: CreditCard },
  { path: "/admin/customers", label: "Customers", icon: Users },
  { path: "/admin/barber", label: "Barber", icon: UserRoundCog },
  { path: "/admin/services", label: "Services", icon: Scissors },
  { path: "/admin/inventory", label: "Inventory", icon: Package },
  { path: "/admin/promotions", label: "Promotions", icon: Tag },
  { path: "/admin/reports", label: "Reports", icon: BarChart3 },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async (): Promise<void> => {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);

    try {
      await api.auth.logout();
    } catch {
      // Ignore API logout errors and clear session on the client.
    } finally {
      clearAuthSession();
      setSidebarOpen(false);
      setIsLoggingOut(false);
      router.push("/auth");
    }
  };

  useEffect(() => {
    const sync = (): void => {
      const session = getAuthSession();
      setCurrentUser(session?.user ?? null);

      if (!session) {
        router.replace("/auth");
        return;
      }

      if (session.user.role !== "admin") {
        router.replace(session.user.role === "barber" ? "/barber" : "/member");
      }
    };

    sync();
    return onSessionChange(sync);
  }, [router]);

  if (!currentUser || currentUser.role !== "admin") {
    return null;
  }

  return (
    <div className="min-h-screen bg-background fx-enter">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden fx-enter" onClick={() => setSidebarOpen(false)} />}

      {/* Sidebar */}
      <aside
        className={`
        fixed top-0 left-0 z-50 h-screen w-64 bg-sidebar border-r border-sidebar-border
        transform transition-transform duration-200 ease-in-out
        lg:translate-x-0
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
      `}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between h-16 px-6 border-b border-sidebar-border">
            <div className="flex items-center gap-2">
              <div className="size-8 rounded-lg bg-sidebar-primary flex items-center justify-center">
                <Scissors className="size-4 text-sidebar-primary-foreground" />
              </div>
              <span className="font-semibold">Admin Panel</span>
            </div>
            <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-sidebar-foreground/60 hover:text-sidebar-foreground">
              <X className="size-5" />
            </button>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 fx-stagger">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.path;

              return (
                <Link
                  key={item.path}
                  href={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={`
                    flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors fx-hover-lift
                    ${isActive ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"}
                  `}
                >
                  <Icon className="size-5" />
                  <span className="font-medium">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="p-4 border-t border-sidebar-border">
            <Link href="/" className="flex items-center gap-2 text-sm text-sidebar-foreground/60 hover:text-sidebar-foreground fx-hover-lift">
              Back to Store
            </Link>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 h-16 border-b border-border bg-card/50 backdrop-blur-sm">
          <div className="flex items-center justify-between h-full px-4 sm:px-6 lg:px-8">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-foreground/60 hover:text-foreground">
              <Menu className="size-6" />
            </button>

            <div className="flex items-center gap-4 ml-auto">
              <div className="text-sm text-muted-foreground">{currentUser.name}</div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground/80 hover:text-foreground hover:bg-secondary transition-colors"
                disabled={isLoggingOut}
              >
                <LogOut className="size-4" />
                {isLoggingOut ? "Logging out..." : "Logout"}
              </button>
            </div>
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8 fx-page-enter">{children}</main>
      </div>
    </div>
  );
}
