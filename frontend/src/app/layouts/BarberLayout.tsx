"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, Calendar, CalendarClock, List, Scissors, Menu, X, LogOut } from "lucide-react";
import { api, clearAuthSession, getAuthSession, onSessionChange, User as AuthUser } from "@/src/lib/api";

const navItems = [
  { path: "/barber", label: "Schedule", icon: Calendar },
  { path: "/barber/bookings", label: "Today's Jobs", icon: List },
  { path: "/barber/leave", label: "Request Cuti", icon: CalendarClock },
  { path: "/barber/performance", label: "Performa", icon: BarChart3 },
];

export function BarberLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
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
      setMenuOpen(false);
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

      if (session.user.role !== "barber") {
        router.replace(session.user.role === "admin" ? "/admin" : "/member");
      }
    };

    sync();
    return onSessionChange(sync);
  }, [router]);

  if (!currentUser || currentUser.role !== "barber") {
    return null;
  }

  return (
    <div className="min-h-screen bg-background fx-enter">
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50 fx-pop">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            <div className="flex items-center gap-2 fx-hover-lift">
              <div className="size-10 rounded-xl bg-primary flex items-center justify-center transition-transform duration-300 hover:-rotate-6 hover:scale-105">
                <Scissors className="size-5 text-primary-foreground" />
              </div>
              <span className="text-lg sm:text-xl font-semibold">Barber Panel</span>
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="sm:hidden p-2 rounded-lg border border-border text-foreground/80 hover:text-foreground hover:bg-secondary fx-pressable"
              aria-label="Toggle barber navigation"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>

            <nav className="hidden sm:flex items-center gap-2 md:gap-4 fx-stagger">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.path;

                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    className={`
                        flex items-center gap-2 px-3 md:px-4 py-2 rounded-lg transition-colors font-medium text-sm md:text-base fx-hover-lift
                      ${isActive ? "bg-primary text-primary-foreground" : "text-foreground/70 hover:bg-secondary hover:text-foreground"}
                    `}
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </Link>
                );
              })}

              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 px-3 md:px-4 py-2 rounded-lg transition-colors font-medium text-sm md:text-base text-foreground/70 hover:bg-secondary hover:text-foreground fx-pressable"
                disabled={isLoggingOut}
              >
                <LogOut className="size-4" />
                {isLoggingOut ? "Logging out..." : "Logout"}
              </button>
            </nav>
          </div>

          {menuOpen && (
            <nav className="sm:hidden pb-4 flex flex-col gap-2 fx-pop fx-stagger">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.path;

                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    onClick={() => setMenuOpen(false)}
                    className={`
                      flex items-center gap-2 px-3 py-2 rounded-lg transition-colors font-medium fx-hover-lift
                      ${isActive ? "bg-primary text-primary-foreground" : "text-foreground/70 hover:bg-secondary hover:text-foreground"}
                    `}
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </Link>
                );
              })}

              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 px-3 py-2 rounded-lg transition-colors font-medium text-foreground/70 hover:bg-secondary hover:text-foreground text-left fx-pressable"
                disabled={isLoggingOut}
              >
                <LogOut className="size-4" />
                {isLoggingOut ? "Logging out..." : "Logout"}
              </button>
            </nav>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 fx-page-enter">{children}</main>
    </div>
  );
}
