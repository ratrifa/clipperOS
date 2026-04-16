"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Tag, Users, TrendingUp, Gift, RefreshCw, Trash2 } from "lucide-react";
import { api, ApiError, Customer, Promotion } from "@/src/lib/api";

function formatDate(date: string | null) {
  if (!date) return "No expiry";
  return new Date(date).toLocaleDateString("id-ID", { dateStyle: "medium" });
}

export function PromotionPage() {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  async function loadData(showRefresh = false) {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      setError(null);
      const [promotionResponse, customerResponse] = await Promise.all([
        api.promotion.list({
          per_page: 100,
          search: searchTerm.trim() || undefined,
        }),
        api.customer.list({ per_page: 100 }),
      ]);

      setPromotions(promotionResponse.data);
      setCustomers(customerResponse.data);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal memuat data promosi.";
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadData(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm]);

  const stats = useMemo(() => {
    const activePromos = promotions.filter((promo) => promo.is_active).length;
    const totalUsage = promotions.reduce((sum, promo) => sum + promo.used_count, 0);
    const loyaltyMembers = customers.length;
    const activeMembers = customers.filter((customer) => customer.total_visits > 0).length;

    return { activePromos, totalUsage, loyaltyMembers, activeMembers };
  }, [customers, promotions]);

  const handleToggleActive = async (promotion: Promotion) => {
    setUpdatingId(promotion.id);
    try {
      const response = await api.promotion.update(promotion.id, { is_active: !promotion.is_active });
      setPromotions((prev) =>
        prev.map((item) => (item.id === promotion.id ? response.data : item)),
      );
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal mengubah status promosi.";
      window.alert(message);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (promotion: Promotion) => {
    const confirmed = window.confirm(`Hapus promosi ${promotion.code}?`);
    if (!confirmed) return;

    setDeletingId(promotion.id);
    try {
      await api.promotion.delete(promotion.id);
      setPromotions((prev) => prev.filter((item) => item.id !== promotion.id));
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal menghapus promosi.";
      window.alert(message);
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-muted-foreground">
        Memuat data promosi...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-foreground">Promotions & Loyalty</h1>
        <p className="mt-1 text-sm text-muted-foreground">Kelola kode promo aktif dan performa program loyalty.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-primary/15 p-2.5 text-primary">
              <Tag className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-foreground">{promotions.length}</p>
              <p className="text-sm text-muted-foreground">Total Promos</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-primary/15 p-2.5 text-primary">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-foreground">{stats.activePromos}</p>
              <p className="text-sm text-muted-foreground">Active</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-primary/15 p-2.5 text-primary">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-foreground">{stats.totalUsage}</p>
              <p className="text-sm text-muted-foreground">Total Usage</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-primary/15 p-2.5 text-primary">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-foreground">{stats.loyaltyMembers}</p>
              <p className="text-sm text-muted-foreground">Loyalty Members</p>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Cari nama promo atau kode..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="w-full rounded-lg border border-border py-2.5 pl-10 pr-4 text-sm transition focus:border-primary focus:outline-none"
            />
          </div>

          <button
            onClick={() => loadData(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-foreground transition hover:bg-secondary/40"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>{promotions.length} promosi</span>
          {error ? <span className="font-medium text-destructive">{error}</span> : null}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {promotions.length === 0 ? (
            <div className="col-span-full rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              Tidak ada promosi untuk filter saat ini.
            </div>
          ) : (
            promotions.map((promotion) => (
              <div key={promotion.id} className="rounded-xl border border-border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-foreground">{promotion.name}</h3>
                    <code className="mt-1 inline-flex rounded bg-secondary/60 px-2 py-1 text-xs font-semibold text-foreground">
                      {promotion.code}
                    </code>
                  </div>

                  <div className="text-right">
                    <p className="text-2xl font-semibold text-primary">
                      {promotion.type === "percentage" ? `${promotion.value}%` : `Rp ${Math.round(promotion.value).toLocaleString("id-ID")}`}
                    </p>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                        promotion.is_active ? "bg-primary/15 text-primary" : "bg-secondary/60 text-muted-foreground"
                      }`}
                    >
                      {promotion.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Start Date</p>
                    <p className="font-medium text-foreground">{formatDate(promotion.starts_at)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">End Date</p>
                    <p className="font-medium text-foreground">{formatDate(promotion.ends_at)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Usage</p>
                    <p className="font-medium text-foreground">
                      {promotion.used_count}
                      {promotion.usage_limit ? ` / ${promotion.usage_limit}` : " uses"}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Min Spend</p>
                    <p className="font-medium text-foreground">
                      {promotion.min_spend > 0
                        ? `Rp ${Math.round(promotion.min_spend).toLocaleString("id-ID")}`
                        : "None"}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border/60 pt-4">
                  <button
                    onClick={() => handleToggleActive(promotion)}
                    disabled={updatingId === promotion.id}
                    className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-foreground transition hover:bg-secondary/40 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {updatingId === promotion.id
                      ? "Updating..."
                      : promotion.is_active
                        ? "Deactivate"
                        : "Activate"}
                  </button>

                  <button
                    onClick={() => handleDelete(promotion)}
                    disabled={deletingId === promotion.id}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-destructive/30 px-3 py-2 text-xs font-medium text-destructive transition hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {deletingId === promotion.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Loyalty Snapshot</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg bg-secondary/40 p-4">
            <p className="text-sm text-muted-foreground">Total Members</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{stats.loyaltyMembers}</p>
          </div>
          <div className="rounded-lg bg-secondary/40 p-4">
            <p className="text-sm text-muted-foreground">Members With Visits</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{stats.activeMembers}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

