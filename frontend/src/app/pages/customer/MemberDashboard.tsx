"use client";

import { useEffect, useState } from "react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import Link from "next/link";
import { Calendar, Star, Gift, Clock, Scissors, Award, AlertCircle, Copy, Check } from "lucide-react";
import { api, getAuthSession, onSessionChange, Promotion, User as AuthUser } from "@/src/lib/api";
import { formatRupiah } from "@/src/lib/currency";
import { toast } from "sonner";

type MemberDashboardData = Awaited<ReturnType<typeof api.dashboard.member>>["data"];

function getDashboardPath(role: AuthUser["role"]): string {
  if (role === "admin") {
    return "/admin";
  }

  if (role === "barber") {
    return "/barber";
  }

  return "/member";
}

export function MemberDashboard() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [dashboardData, setDashboardData] = useState<MemberDashboardData | null>(null);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [copiedPromotionId, setCopiedPromotionId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const syncSession = (): void => {
      const session = getAuthSession();
      setCurrentUser(session?.user ?? null);
    };

    syncSession();
    return onSessionChange(syncSession);
  }, []);

  useEffect(() => {
    let active = true;

    const session = getAuthSession();
    if (!session || session.user.role !== "customer") {
      setIsLoading(false);
      return;
    }

    const loadData = async (): Promise<void> => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const memberDashboard = await api.dashboard.member();

        if (!active) {
          return;
        }

        setDashboardData(memberDashboard.data);
        setPromotions(memberDashboard.data.available_promotions ?? []);
      } catch (error) {
        if (!active) {
          return;
        }

        setErrorMessage(error instanceof Error ? error.message : "Failed to load dashboard data.");
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void loadData();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!copiedPromotionId) {
      return;
    }

    const timer = window.setTimeout(() => {
      setCopiedPromotionId(null);
    }, 2000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [copiedPromotionId]);

  const handleCopyPromotion = async (promotion: Promotion): Promise<void> => {
    if (!navigator.clipboard?.writeText) {
      toast.error("Clipboard is not available in this browser.");
      return;
    }

    try {
      await navigator.clipboard.writeText(promotion.code);
      setCopiedPromotionId(promotion.id);
      toast.success(`Promo code ${promotion.code} copied.`);
    } catch {
      toast.error("Failed to copy promo code.");
    }
  };

  if (!currentUser) {
    return (
      <div className="min-h-screen py-12">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <Card>
            <h1 className="text-2xl font-bold mb-2">Member Dashboard</h1>
            <p className="text-muted-foreground mb-4">Please sign in to view your dashboard and booking history.</p>
            <Button asChild>
              <Link href="/auth">Sign In</Link>
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  if (currentUser.role !== "customer") {
    return (
      <div className="min-h-screen py-12">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <Card>
            <h1 className="text-2xl font-bold mb-2">Member Dashboard</h1>
            <p className="text-muted-foreground mb-4">Your account is currently signed in as {currentUser.role}. Open the correct dashboard.</p>
            <Button asChild>
              <Link href={getDashboardPath(currentUser.role)}>Open Dashboard</Link>
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Card>
            <p className="text-muted-foreground">Loading your member dashboard...</p>
          </Card>
        </div>
      </div>
    );
  }

  const profile = dashboardData?.profile;
  const loyaltyPoints = profile?.loyalty_points ?? 0;
  const nextReward = Math.max(500, Math.ceil((loyaltyPoints + 1) / 500) * 500);
  const progress = Math.min((loyaltyPoints / nextReward) * 100, 100);

  const bookingHistory = dashboardData?.recent_sales ?? [];
  const upcomingBookings = dashboardData?.upcoming_bookings ?? [];

  return (
    <div className="min-h-screen py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Member Dashboard</h1>
          <p className="text-muted-foreground">Welcome back, {profile?.name ?? currentUser.name}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button asChild variant="outline" size="sm">
              <Link href="/member/settings">Settings</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/book">Book Again</Link>
            </Button>
          </div>
        </div>

        {errorMessage && (
          <Card className="mb-6 border-destructive/40 bg-destructive/10 text-destructive">
            <div className="flex items-start gap-2 text-sm">
              <AlertCircle className="size-4 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          </Card>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <div className="flex items-center gap-4">
              <div className="size-12 rounded-xl bg-primary/20 flex items-center justify-center">
                <Star className="size-6 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{loyaltyPoints}</p>
                <p className="text-sm text-muted-foreground">Loyalty Points</p>
              </div>
            </div>
            <div className="mt-4">
              <div className="flex justify-between text-sm mb-1.5">
                <span className="text-muted-foreground">Next reward</span>
                <span className="font-medium">{nextReward} pts</span>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center gap-4">
              <div className="size-12 rounded-xl bg-primary/20 flex items-center justify-center">
                <Scissors className="size-6 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{profile?.total_visits ?? 0}</p>
                <p className="text-sm text-muted-foreground">Total Visits</p>
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center gap-4">
              <div className="size-12 rounded-xl bg-primary/20 flex items-center justify-center">
                <Gift className="size-6 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{promotions.length}</p>
                <p className="text-sm text-muted-foreground">Active Promos</p>
              </div>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold">Recent Transactions</h2>
              </div>

              <div className="space-y-4">
                {bookingHistory.length > 0 ? (
                  bookingHistory.map((sale) => {
                    const soldAt = new Date(sale.sold_at);
                    return (
                      <Card key={sale.id} hover>
                        <div className="flex items-start justify-between">
                          <div className="flex gap-4">
                            <div className="size-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                              <Scissors className="size-6 text-primary" />
                            </div>
                            <div>
                              <h3 className="font-semibold mb-1">{sale.items?.[0]?.name ?? sale.booking?.service?.name ?? "Service"}</h3>
                              <p className="text-sm text-muted-foreground mb-1">with {sale.barber?.display_name ?? "Barber"}</p>
                              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <Calendar className="size-4" />
                                  {soldAt.toLocaleDateString("en-US")}
                                </span>
                                <span className="flex items-center gap-1">
                                  <Clock className="size-4" />
                                  {soldAt.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-primary">{formatRupiah(sale.total)}</p>
                            <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-primary/20 text-xs font-medium text-primary">{sale.status}</span>
                          </div>
                        </div>
                      </Card>
                    );
                  })
                ) : (
                  <Card>
                    <p className="text-muted-foreground text-sm">No transaction history yet.</p>
                  </Card>
                )}
              </div>
            </div>

            <div>
              <h2 className="text-xl font-semibold mb-4">Upcoming Bookings</h2>
              <div className="space-y-4">
                {upcomingBookings.length > 0 ? (
                  upcomingBookings.map((booking) => {
                    const scheduleDate = new Date(booking.schedule_at);

                    return (
                      <Card key={booking.id}>
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <p className="font-semibold">{booking.service?.name ?? "Service"}</p>
                            <p className="text-sm text-muted-foreground">{booking.barber?.display_name ?? "Barber"}</p>
                            <p className="text-sm text-muted-foreground mt-1">
                              {scheduleDate.toLocaleDateString("en-US", {
                                weekday: "short",
                                month: "short",
                                day: "numeric",
                              })}
                              {" • "}
                              {scheduleDate.toLocaleTimeString("en-US", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                          <span className="text-sm px-2 py-1 rounded-md bg-primary/15 text-primary">{booking.status}</span>
                        </div>
                      </Card>
                    );
                  })
                ) : (
                  <Card>
                    <p className="text-muted-foreground text-sm">No upcoming bookings.</p>
                  </Card>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <Gift className="size-5 text-primary" />
                Your Promotions
              </h2>
              <div className="space-y-4">
                {promotions.length > 0 ? (
                  promotions.slice(0, 3).map((promo) => (
                    <Card
                      key={promo.id}
                      hover
                      role="button"
                      tabIndex={0}
                      onClick={() => void handleCopyPromotion(promo)}
                      onKeyDown={(event) => {
                        if (event.key !== "Enter" && event.key !== " ") {
                          return;
                        }

                        event.preventDefault();
                        void handleCopyPromotion(promo);
                      }}
                      className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20"
                    >
                      <h3 className="font-semibold mb-1">{promo.name}</h3>
                      <p className="text-sm text-muted-foreground mb-3">Tap this card to copy the promo code for checkout.</p>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">{promo.ends_at ? `Valid until ${new Date(promo.ends_at).toLocaleDateString("en-US")}` : "No expiry"}</span>
                        <div className="flex items-center gap-2">
                          <code className="px-2 py-1 rounded bg-background border border-border text-xs font-mono font-medium">{promo.code}</code>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                            {copiedPromotionId === promo.id ? <Check className="size-3" /> : <Copy className="size-3" />}
                            {copiedPromotionId === promo.id ? "Copied" : "Copy"}
                          </span>
                        </div>
                      </div>
                    </Card>
                  ))
                ) : (
                  <Card>
                    <p className="text-sm text-muted-foreground">No eligible promotions are available right now. Used promos are automatically hidden.</p>
                  </Card>
                )}
              </div>
            </div>

            <Card className="bg-gradient-to-br from-primary/20 to-primary/10 border-primary/30">
              <div className="flex items-center gap-3 mb-4">
                <div className="size-12 rounded-xl bg-primary flex items-center justify-center">
                  <Award className="size-6 text-primary-foreground" />
                </div>
                <div>
                  <h3 className="font-semibold">Member Tier</h3>
                  <p className="text-sm text-muted-foreground">{loyaltyPoints >= 2000 ? "Platinum" : loyaltyPoints >= 1000 ? "Gold" : loyaltyPoints >= 500 ? "Silver" : "Bronze"}</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">Earn {Math.max(nextReward - loyaltyPoints, 0)} more points to reach your next reward milestone.</p>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
