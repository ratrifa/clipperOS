"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { DollarSign, Users, Calendar, Clock, Scissors, AlertCircle } from "lucide-react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { api, Booking } from "@/src/lib/api";
import { formatRupiah } from "@/src/lib/currency";
import { ScrollArea } from "../../components/ui/scroll-area";

type AdminDashboardData = Awaited<ReturnType<typeof api.dashboard.admin>>["data"];

function toTime(value: string): string {
  return new Date(value).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AdminDashboard() {
  const [dashboardData, setDashboardData] = useState<AdminDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadData = async (): Promise<void> => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const response = await api.dashboard.admin();
        if (!active) {
          return;
        }

        setDashboardData(response.data);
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

  const todaysSchedule: Booking[] = dashboardData?.todays_schedule ?? [];

  const revenueData = useMemo(
    () =>
      (dashboardData?.weekly_revenue ?? []).map((item) => ({
        day: item.day,
        revenue: item.revenue,
      })),
    [dashboardData],
  );

  const serviceData = useMemo(
    () =>
      (dashboardData?.popular_services ?? []).map((item) => ({
        service: item.service,
        count: item.count,
      })),
    [dashboardData],
  );

  if (isLoading) {
    return (
      <Card>
        <p className="text-muted-foreground">Loading admin dashboard...</p>
      </Card>
    );
  }

  if (!dashboardData) {
    return (
      <Card>
        <p className="text-muted-foreground">Dashboard data unavailable.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Dashboard</h1>
        <p className="text-muted-foreground">
          Today is{" "}
          {new Date().toLocaleDateString("en-US", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </p>
      </div>

      {errorMessage && (
        <Card className="border-destructive/40 bg-destructive/10 text-destructive">
          <div className="flex items-start gap-2 text-sm">
            <AlertCircle className="size-4 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Today's Revenue</p>
            <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <DollarSign className="size-5 text-primary" />
            </div>
          </div>
          <p className="text-3xl font-bold mb-1">{formatRupiah(dashboardData.metrics.todays_revenue)}</p>
          <p className="text-sm text-muted-foreground">Paid sales only</p>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Today's Bookings</p>
            <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Calendar className="size-5 text-primary" />
            </div>
          </div>
          <p className="text-3xl font-bold mb-1">{dashboardData.metrics.todays_bookings}</p>
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <span>{dashboardData.metrics.remaining_bookings} remaining</span>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Total Customers</p>
            <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Users className="size-5 text-primary" />
            </div>
          </div>
          <p className="text-3xl font-bold mb-1">{dashboardData.metrics.total_customers}</p>
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <span>Registered and guest customers</span>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Avg. Service Time</p>
            <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Clock className="size-5 text-primary" />
            </div>
          </div>
          <p className="text-3xl font-bold mb-1">{dashboardData.metrics.average_service_time} min</p>
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <span>Across all active services</span>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="font-semibold mb-4">Revenue This Week</h3>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={revenueData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="day" stroke="var(--color-muted-foreground)" />
              <YAxis stroke="var(--color-muted-foreground)" />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--color-card)",
                  border: "1px solid var(--color-border)",
                  borderRadius: "8px",
                }}
              />
              <Line type="monotone" dataKey="revenue" stroke="var(--color-primary)" strokeWidth={2} dot={{ fill: "var(--color-primary)", r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <h3 className="font-semibold mb-4">Popular Services</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={serviceData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="service" stroke="var(--color-muted-foreground)" />
              <YAxis stroke="var(--color-muted-foreground)" />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--color-card)",
                  border: "1px solid var(--color-border)",
                  borderRadius: "8px",
                }}
              />
              <Bar dataKey="count" fill="var(--color-primary)" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">

          <ScrollArea className="h-100 rounded-md border p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Today's Schedule</h3>
              <Button size="sm" variant="outline">
                View All
              </Button>
            </div>
            <div className="space-y-3">
              {todaysSchedule.length > 0 ? (
                todaysSchedule.map((booking) => (
                  <div key={booking.id} className="flex items-center justify-between p-3 rounded-xl bg-secondary/30 hover:bg-secondary/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center">
                        <Scissors className="size-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">{booking.customer?.name ?? "Customer"}</p>
                        <p className="text-xs text-muted-foreground">
                          {booking.service?.name ?? "Service"} • {booking.barber?.display_name ?? "Barber"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium">{toTime(booking.schedule_at)}</span>
                      <span className="px-2 py-1 rounded-md text-xs font-medium bg-primary/20 text-primary">{booking.status.replace("_", " ")}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No bookings scheduled for today.</p>
              )}
            </div>
          </ScrollArea>

        </div>

        <div className="space-y-6">
          <Card className="border-destructive/50 bg-destructive/5">
            <div className="flex items-start gap-3 mb-3">
              <AlertCircle className="size-5 text-destructive flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-sm">Low Stock Alert</h3>
                <p className="text-xs text-muted-foreground mt-1">{dashboardData.low_stock_items.length} items need restocking</p>
              </div>
            </div>
            <div className="space-y-2">
              {dashboardData.low_stock_items.slice(0, 4).map((item) => (
                <div key={item.id} className="p-2 rounded-lg bg-background border border-border">
                  <p className="text-sm font-medium mb-1">{item.name}</p>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Stock: {item.stock} units</span>
                    <span className="text-destructive">Min: {item.threshold}</span>
                  </div>
                </div>
              ))}
            </div>
            <Button size="sm" variant="outline" className="w-full mt-3">
              Manage Inventory
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
