"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, DollarSign, Users, Calendar, TrendingUp, TrendingDown, RefreshCw } from "lucide-react";
import { api, ApiError } from "@/src/lib/api";
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

type ReportsData = Awaited<ReturnType<typeof api.report.overview>>["data"];

const PIE_COLORS = ["var(--color-chart-1)", "var(--color-chart-2)", "var(--color-chart-3)", "var(--color-chart-4)", "var(--color-chart-5)", "var(--color-primary)"];

export function ReportsPage() {
  const [reportsData, setReportsData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadReports(showRefresh = false) {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      setError(null);
      const response = await api.report.overview();
      setReportsData(response.data);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal memuat laporan analytics.";
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadReports(false);
  }, []);

  const formattedServiceBreakdown = useMemo(() => {
    if (!reportsData) return [];

    return reportsData.service_breakdown.map((item, index) => ({
      ...item,
      color: PIE_COLORS[index % PIE_COLORS.length],
    }));
  }, [reportsData]);

  if (loading || !reportsData) {
    return <div className="rounded-xl border border-border bg-card p-8 text-muted-foreground">Memuat data laporan...</div>;
  }

  const { metrics } = reportsData;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-foreground">Reports & Analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">Insight performa bisnis berdasarkan data transaksi aktual.</p>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => loadReports(true)} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-foreground transition hover:bg-secondary/40">
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90">
            <Download className="h-4 w-4" />
            Export Report
          </button>
        </div>
      </div>

      {error ? <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Monthly Revenue</p>
            <DollarSign className="h-5 w-5 text-primary" />
          </div>
          <p className="text-3xl font-semibold text-foreground">Rp {Math.round(metrics.monthly_revenue).toLocaleString("id-ID")}</p>
          <div className={`mt-2 inline-flex items-center gap-1 text-sm ${metrics.revenue_change_percentage >= 0 ? "text-primary" : "text-destructive"}`}>
            {metrics.revenue_change_percentage >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
            <span>{Math.abs(metrics.revenue_change_percentage).toFixed(1)}% vs last month</span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Total Bookings</p>
            <Calendar className="h-5 w-5 text-primary" />
          </div>
          <p className="text-3xl font-semibold text-foreground">{metrics.total_bookings}</p>
          <p className="mt-2 text-sm text-muted-foreground">This month</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">New Customers</p>
            <Users className="h-5 w-5 text-primary" />
          </div>
          <p className="text-3xl font-semibold text-foreground">{metrics.new_customers}</p>
          <p className="mt-2 text-sm text-muted-foreground">This month</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Avg. Transaction</p>
            <DollarSign className="h-5 w-5 text-primary" />
          </div>
          <p className="text-3xl font-semibold text-foreground">Rp {Math.round(metrics.average_transaction).toLocaleString("id-ID")}</p>
          <p className="mt-2 text-sm text-muted-foreground">Per sale</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <h3 className="mb-4 text-lg font-semibold text-foreground">Revenue vs Expenses</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={reportsData.monthly_revenue}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="month" stroke="var(--color-muted-foreground)" />
              <YAxis stroke="var(--color-muted-foreground)" />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="revenue" stroke="var(--color-primary)" strokeWidth={2} name="Revenue" />
              <Line type="monotone" dataKey="expenses" stroke="var(--color-destructive)" strokeWidth={2} name="Expenses" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <h3 className="mb-4 text-lg font-semibold text-foreground">Barber Performance</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={reportsData.barber_performance}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="barber" stroke="var(--color-muted-foreground)" />
              <YAxis stroke="var(--color-muted-foreground)" />
              <Tooltip />
              <Legend />
              <Bar dataKey="bookings" fill="var(--color-chart-2)" radius={[6, 6, 0, 0]} name="Bookings" />
              <Bar dataKey="revenue" fill="var(--color-primary)" radius={[6, 6, 0, 0]} name="Revenue" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <h3 className="mb-4 text-lg font-semibold text-foreground">Service Distribution</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={formattedServiceBreakdown} cx="50%" cy="50%" labelLine={false} label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`} outerRadius={100} dataKey="value">
                {formattedServiceBreakdown.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <h3 className="mb-4 text-lg font-semibold text-foreground">Top Customers</h3>
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-2 py-2">Rank</th>
                  <th className="px-2 py-2">Customer</th>
                  <th className="px-2 py-2">Visits</th>
                  <th className="px-2 py-2 text-right">Total Spent</th>
                </tr>
              </thead>
              <tbody>
                {reportsData.top_customers.map((customer, index) => (
                  <tr key={customer.name} className="border-b border-border/60 text-sm text-foreground">
                    <td className="px-2 py-3">#{index + 1}</td>
                    <td className="px-2 py-3 font-medium text-foreground">{customer.name}</td>
                    <td className="px-2 py-3">{customer.visits}</td>
                    <td className="px-2 py-3 text-right font-semibold text-primary">Rp {Math.round(customer.spent).toLocaleString("id-ID")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
