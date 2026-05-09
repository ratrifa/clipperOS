"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CalendarCheck2, DollarSign, RefreshCw, Scissors, Star, Wallet } from "lucide-react";
import { api, ApiError, type BarberCommission, type Booking, getAuthSession, onSessionChange, type User as AuthUser } from "@/src/lib/api";
import { Badge } from "@/src/app/components/ui/badge";
import { Button } from "@/src/app/components/ui/Button";
import { Card } from "@/src/app/components/ui/Card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/src/app/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/src/app/components/ui/tabs";
import { formatRupiah } from "@/src/lib/currency";

type BarberDashboardData = Awaited<ReturnType<typeof api.dashboard.barber>>["data"];

type CommissionRow = {
  serviceId: number;
  serviceName: string;
  completedCount: number;
  revenue: number;
  mode: "percent" | "fixed" | "unset";
  value: number;
  earnedCommission: number;
};

function toApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return Object.values(error.errors)[0]?.[0] ?? error.message;
  }

  return fallback;
}

export function BarberPerformance() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [dashboardData, setDashboardData] = useState<BarberDashboardData | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [commissions, setCommissions] = useState<BarberCommission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const sync = (): void => {
      const session = getAuthSession();
      setCurrentUser(session?.user ?? null);
    };

    sync();
    return onSessionChange(sync);
  }, []);

  const barberId = currentUser?.barber?.id ?? null;

  async function loadData(showRefresh = false): Promise<void> {
    if (!barberId) {
      setDashboardData(null);
      setBookings([]);
      setCommissions([]);
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    if (showRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      setErrorMessage(null);
      const [dashboardResponse, bookingResponse, commissionResponse] = await Promise.all([api.dashboard.barber(), api.booking.list({ per_page: 300 }), api.barberPortal.commissions()]);

      setDashboardData(dashboardResponse.data);
      setBookings(bookingResponse.data);
      setCommissions(commissionResponse.data);
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal memuat data performa barber."));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    void loadData(false);
  }, [barberId]);

  const completedBookings = useMemo(() => bookings.filter((booking) => booking.status === "completed"), [bookings]);

  const now = new Date();

  const completedThisMonth = useMemo(
    () =>
      completedBookings.filter((booking) => {
        const scheduleDate = new Date(booking.schedule_at);
        return scheduleDate.getMonth() === now.getMonth() && scheduleDate.getFullYear() === now.getFullYear();
      }),
    [completedBookings, now],
  );

  const totalRevenue = useMemo(() => completedBookings.reduce((sum, booking) => sum + booking.price, 0), [completedBookings]);

  const monthlyRevenue = useMemo(() => completedThisMonth.reduce((sum, booking) => sum + booking.price, 0), [completedThisMonth]);

  const averageTicket = useMemo(() => {
    if (completedBookings.length === 0) {
      return 0;
    }

    return totalRevenue / completedBookings.length;
  }, [completedBookings.length, totalRevenue]);

  const commissionRows = useMemo(() => {
    const perService = new Map<number, { serviceName: string; completedCount: number; revenue: number }>();

    completedBookings.forEach((booking) => {
      const serviceId = booking.service?.id;
      if (!serviceId) {
        return;
      }

      const existing = perService.get(serviceId) ?? {
        serviceName: booking.service?.name ?? `Service #${serviceId}`,
        completedCount: 0,
        revenue: 0,
      };

      perService.set(serviceId, {
        serviceName: booking.service?.name ?? existing.serviceName,
        completedCount: existing.completedCount + 1,
        revenue: existing.revenue + booking.price,
      });
    });

    commissions.forEach((rule) => {
      if (!perService.has(rule.service_id)) {
        perService.set(rule.service_id, {
          serviceName: rule.service?.name ?? `Service #${rule.service_id}`,
          completedCount: 0,
          revenue: 0,
        });
      }
    });

    const rows: CommissionRow[] = Array.from(perService.entries()).map(([serviceId, aggregate]) => {
      const rule = commissions.find((item) => item.service_id === serviceId);

      if (!rule) {
        return {
          serviceId,
          serviceName: aggregate.serviceName,
          completedCount: aggregate.completedCount,
          revenue: aggregate.revenue,
          mode: "unset",
          value: 0,
          earnedCommission: 0,
        };
      }

      const value = Number(rule.value);
      const earnedCommission = rule.mode === "percent" ? aggregate.revenue * (value / 100) : aggregate.completedCount * value;

      return {
        serviceId,
        serviceName: aggregate.serviceName,
        completedCount: aggregate.completedCount,
        revenue: aggregate.revenue,
        mode: rule.mode,
        value,
        earnedCommission,
      };
    });

    return rows.sort((a, b) => b.earnedCommission - a.earnedCommission);
  }, [commissions, completedBookings]);

  const totalCommission = useMemo(() => commissionRows.reduce((sum, row) => sum + row.earnedCommission, 0), [commissionRows]);

  const netRevenue = Math.max(totalRevenue - totalCommission, 0);

  if (!currentUser) {
    return (
      <Card>
        <h1 className="mb-2 text-2xl font-bold">Performa Barber</h1>
        <p className="text-muted-foreground">Silakan login sebagai barber untuk mengakses halaman ini.</p>
      </Card>
    );
  }

  if (currentUser.role !== "barber") {
    return (
      <Card>
        <h1 className="mb-2 text-2xl font-bold">Performa Barber</h1>
        <p className="text-muted-foreground">Halaman ini hanya tersedia untuk akun barber.</p>
      </Card>
    );
  }

  if (!barberId) {
    return (
      <Card>
        <h1 className="mb-2 text-2xl font-bold">Performa Barber</h1>
        <p className="text-muted-foreground">Profil barber tidak ditemukan pada akun ini.</p>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card>
        <p className="text-muted-foreground">Memuat performa barber...</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Performa Barber</h1>
          <p className="text-muted-foreground">Pantau metrik kerja dan komisi yang didapatkan.</p>
        </div>

        {/* <Button type="button" variant="outline" onClick={() => void loadData(true)}>
          <RefreshCw className={`size-4 ${isRefreshing ? "animate-spin" : ""}`} />
          Refresh
        </Button> */}
      </div>

      {errorMessage ? (
        <Card className="border-destructive/40 bg-destructive/10 text-destructive">
          <div className="flex items-start gap-2 text-sm">
            <AlertCircle className="mt-0.5 size-4" />
            <span>{errorMessage}</span>
          </div>
        </Card>
      ) : null}

      {/* <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card>
          <p className="text-sm text-muted-foreground">Job Hari Ini</p>
          <p className="mt-1 text-3xl font-bold">{dashboardData?.metrics.today ?? 0}</p>
        </Card>

        <Card>
          <p className="text-sm text-muted-foreground">Completed</p>
          <p className="mt-1 text-3xl font-bold">{completedBookings.length}</p>
        </Card>

        <Card>
          <p className="text-sm text-muted-foreground">Revenue Bulan Ini</p>
          <p className="mt-1 text-2xl font-bold text-primary">{formatRupiah(monthlyRevenue)}</p>
        </Card>

        <Card>
          <p className="text-sm text-muted-foreground">Komisi Didapat</p>
          <p className="mt-1 text-2xl font-bold text-primary">{formatRupiah(totalCommission)}</p>
        </Card>

        <Card>
          <p className="text-sm text-muted-foreground">Take Home (Net)</p>
          <p className="mt-1 text-2xl font-bold">{formatRupiah(netRevenue)}</p>
        </Card>
      </div> */}

      <Tabs defaultValue="overview" className="space-y-4">
        <div className="w-full overflow-x-auto pb-1">
          <TabsList className="min-w-max justify-start">
            <TabsTrigger value="overview" className="shrink-0">
              Overview
            </TabsTrigger>
            <TabsTrigger value="commission" className="shrink-0">
              Komisi
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="space-y-4">
          <Card className="sm:hidden">
            <div className="grid grid-cols-1 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Schedule Minggu Ini</p>
                <p className="text-2xl font-bold">{dashboardData?.metrics.this_week ?? 0} booking</p>
                <p className="mt-2 text-sm text-muted-foreground">Total durasi terjadwal: {dashboardData?.metrics.minutes_scheduled ?? 0} menit.</p>
              </div>
              <div className="border-t border-border pt-4">
                <p className="text-sm text-muted-foreground">Rating Saat Ini</p>
                <p className="text-2xl font-bold">{Number(dashboardData?.barber?.rating ?? currentUser.barber?.rating ?? 0).toFixed(2)}</p>
                <p className="mt-2 text-sm text-muted-foreground">Rata-rata transaksi selesai: {formatRupiah(averageTicket)}.</p>
              </div>
            </div>
          </Card>
          <div className="hidden sm:grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card>
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-primary/10 p-3 text-primary">
                  <CalendarCheck2 className="size-6" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Schedule Minggu Ini</p>
                  <p className="text-2xl font-bold">{dashboardData?.metrics.this_week ?? 0} booking</p>
                </div>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">Total durasi terjadwal: {dashboardData?.metrics.minutes_scheduled ?? 0} menit.</p>
            </Card>

            <Card>
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-primary/10 p-3 text-primary">
                  <Star className="size-6" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Rating Saat Ini</p>
                  <p className="text-2xl font-bold">{Number(dashboardData?.barber?.rating ?? currentUser.barber?.rating ?? 0).toFixed(2)}</p>
                </div>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">Rata-rata transaksi completed: {formatRupiah(averageTicket)}.</p>
            </Card>
          </div>

          <Card>
            <h3 className="text-lg font-semibold">Ringkasan Pendapatan</h3>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <p className="text-sm text-muted-foreground">Total Revenue</p>
                <p className="mt-1 text-xl font-bold text-primary">{formatRupiah(totalRevenue)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Komisi</p>
                <p className="mt-1 text-xl font-bold text-primary">{formatRupiah(totalCommission)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Net Revenue</p>
                <p className="mt-1 text-xl font-bold">{formatRupiah(netRevenue)}</p>
              </div>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="commission">
          <Card>
            <h3 className="text-lg font-semibold">Breakdown Komisi Per Layanan</h3>
            <p className="mt-1 text-sm text-muted-foreground">Komisi dihitung dari booking berstatus completed berdasarkan rule komisi yang aktif.</p>

            <div className="mt-4 space-y-3 md:hidden">
              {commissionRows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-secondary/30 px-4 py-6 text-center text-sm text-muted-foreground">Belum ada data komisi.</div>
              ) : (
                commissionRows.map((row) => (
                  <div key={row.serviceId} className="rounded-xl border border-border bg-secondary/20 p-3 sm:p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold sm:text-base">{row.serviceName}</p>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {row.mode === "unset" ? (
                            <Badge variant="secondary" className="text-[11px] sm:text-xs">
                              Belum di-set
                            </Badge>
                          ) : row.mode === "percent" ? (
                            <Badge variant="outline" className="text-[11px] sm:text-xs">
                              Percent {row.value}%
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[11px] sm:text-xs">
                              Fixed {formatRupiah(row.value)}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <p className="shrink-0 text-right text-sm font-bold text-primary sm:text-base">{formatRupiah(row.earnedCommission)}</p>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs sm:text-sm">
                      <div className="rounded-lg bg-background/80 px-2 py-2">
                        <p className="text-[11px] text-muted-foreground">Completed</p>
                        <p className="font-semibold">{row.completedCount}</p>
                      </div>
                      <div className="rounded-lg bg-background/80 px-2 py-2">
                        <p className="text-[11px] text-muted-foreground">Revenue</p>
                        <p className="truncate font-semibold">{formatRupiah(row.revenue)}</p>
                      </div>
                      <div className="rounded-lg bg-background/80 px-2 py-2">
                        <p className="text-[11px] text-muted-foreground">Komisi</p>
                        <p className="truncate font-semibold text-primary">{formatRupiah(row.earnedCommission)}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 hidden overflow-x-auto pb-1 md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-44">Layanan</TableHead>
                    <TableHead className="min-w-24">Completed</TableHead>
                    <TableHead className="min-w-28">Revenue</TableHead>
                    <TableHead className="min-w-32">Rule</TableHead>
                    <TableHead className="min-w-28 text-right">Komisi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {commissionRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                        Belum ada data komisi.
                      </TableCell>
                    </TableRow>
                  ) : (
                    commissionRows.map((row) => (
                      <TableRow key={row.serviceId}>
                        <TableCell className="font-medium">{row.serviceName}</TableCell>
                        <TableCell>{row.completedCount}</TableCell>
                        <TableCell>{formatRupiah(row.revenue)}</TableCell>
                        <TableCell>
                          {row.mode === "unset" ? (
                            <Badge variant="secondary">Belum di-set</Badge>
                          ) : row.mode === "percent" ? (
                            <Badge variant="outline">Percent {row.value}%</Badge>
                          ) : (
                            <Badge variant="outline">Fixed {formatRupiah(row.value)}</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-primary">{formatRupiah(row.earnedCommission)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4 text-sm sm:text-base">
              <Wallet className="size-4 text-primary" />
              <span className="text-sm text-muted-foreground">Total Komisi:</span>
              <span className="text-base font-bold text-primary sm:text-lg">{formatRupiah(totalCommission)}</span>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-end gap-2 text-sm sm:text-base">
              <Scissors className="size-4 text-primary" />
              <span className="text-sm text-muted-foreground">Total Revenue:</span>
              <span className="font-semibold">{formatRupiah(totalRevenue)}</span>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-end gap-2 text-sm sm:text-base">
              <DollarSign className="size-4 text-primary" />
              <span className="text-sm text-muted-foreground">Net Revenue:</span>
              <span className="font-semibold">{formatRupiah(netRevenue)}</span>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
