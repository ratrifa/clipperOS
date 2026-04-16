"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Scissors, User, LogIn, Menu, X, LogOut, Shield, Calendar } from "lucide-react";
import { api, clearAuthSession, getAuthSession, onSessionChange, User as AuthUser } from "@/src/lib/api";
import { Toaster } from "sonner";

function getDashboardPath(role: AuthUser["role"]): string {
  if (role === "admin") {
    return "/admin";
  }

  if (role === "barber") {
    return "/barber";
  }

  return "/member";
}

export function RootLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    const syncSession = (): void => {
      const session = getAuthSession();
      setCurrentUser(session?.user ?? null);
    };

    syncSession();
    return onSessionChange(syncSession);
  }, []);

  const dashboardPath = useMemo(() => (currentUser ? getDashboardPath(currentUser.role) : "/member"), [currentUser]);
  const dashboardLabel = useMemo(() => {
    if (!currentUser) {
      return "Dashboard";
    }

    if (currentUser.role === "admin") {
      return "Admin Dashboard";
    }

    if (currentUser.role === "barber") {
      return "Barber Dashboard";
    }

    return "Dashboard";
  }, [currentUser]);

  const handleLogout = async (): Promise<void> => {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);

    try {
      await api.auth.logout();
    } catch {
      // Ignore API logout errors and clear client session anyway.
    } finally {
      clearAuthSession();
      setIsLoggingOut(false);
      setMenuOpen(false);
      router.push("/auth");
    }
  };

  return (
    <div className="min-h-screen bg-background fx-enter">
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50 fx-pop">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link href="/" className="flex items-center gap-2 group fx-hover-lift">
              <div className="size-10 rounded-xl bg-primary flex items-center justify-center transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105">
                <Scissors className="size-5 text-primary-foreground" />
              </div>
              <span className="text-xl font-semibold">Elite Cuts</span>
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="sm:hidden p-2 rounded-lg border border-border text-foreground/80 hover:text-foreground hover:bg-secondary fx-pressable"
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>

            <nav className="hidden sm:flex items-center gap-6 fx-stagger">
              <Link href="/book" className="text-sm font-medium hover:text-primary transition-colors fx-hover-lift">
                Book Now
              </Link>

              {currentUser ? (
                <>
                  <Link href={dashboardPath} className="text-sm font-medium hover:text-primary transition-colors flex items-center gap-2 fx-hover-lift">
                    {currentUser.role === "admin" ? <Shield className="size-4" /> : <User className="size-4" />}
                    {dashboardLabel}
                  </Link>
                  <button type="button" onClick={handleLogout} className="text-sm font-medium hover:text-primary transition-colors flex items-center gap-2 fx-pressable" disabled={isLoggingOut}>
                    <LogOut className="size-4" />
                    {isLoggingOut ? "Logging out..." : "Logout"}
                  </button>
                </>
              ) : (
                <Link href="/auth" className="text-sm font-medium hover:text-primary transition-colors flex items-center gap-2 fx-hover-lift">
                  <LogIn className="size-4" />
                  Login
                </Link>
              )}
            </nav>
          </div>

          {menuOpen && (
            <nav className="sm:hidden pb-4 flex flex-col gap-2 fx-pop fx-stagger">
              <Link href="/book" className="px-3 py-2 rounded-lg text-sm font-medium hover:bg-secondary fx-hover-lift" onClick={() => setMenuOpen(false)}>
                Book Now
              </Link>

              {currentUser ? (
                <>
                  <Link href={dashboardPath} className="px-3 py-2 rounded-lg text-sm font-medium hover:bg-secondary flex items-center gap-2 fx-hover-lift" onClick={() => setMenuOpen(false)}>
                    {currentUser.role === "barber" ? <Calendar className="size-4" /> : <User className="size-4" />}
                    {dashboardLabel}
                  </Link>
                  <button type="button" onClick={handleLogout} className="px-3 py-2 rounded-lg text-sm font-medium hover:bg-secondary flex items-center gap-2 text-left fx-pressable" disabled={isLoggingOut}>
                    <LogOut className="size-4" />
                    {isLoggingOut ? "Logging out..." : "Logout"}
                  </button>
                </>
              ) : (
                <Link href="/auth" className="px-3 py-2 rounded-lg text-sm font-medium hover:bg-secondary flex items-center gap-2 fx-hover-lift" onClick={() => setMenuOpen(false)}>
                  <LogIn className="size-4" />
                  Login
                </Link>
              )}
            </nav>
          )}
        </div>
      </header>

      <main className="fx-page-enter">{children}</main>
      <Toaster position="top-center" richColors />
    </div>
  );
}
