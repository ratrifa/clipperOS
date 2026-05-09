"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Mail, Phone, Calendar, BadgeCheck, Trash2, RefreshCw, UserRound } from "lucide-react";
import { api, ApiError, Customer } from "@/src/lib/api";
import { Combobox } from "@/src/app/components/ui/ComboBox";

const verifiedFilterOptions: Array<{ label: string; value: "all" | "member" | "verified" | "unverified" }> = [
  { label: "Semua", value: "all" },
  { label: "Member", value: "member" },
  { label: "Verified", value: "verified" },
  { label: "Belum Verified", value: "unverified" },
];

function CustomerCardSkeleton() {
  return (
    <div className="rounded-xl border border-border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="h-5 w-36 animate-pulse rounded bg-muted" />
          <div className="h-4 w-20 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-6 w-20 animate-pulse rounded-full bg-muted" />
      </div>

      <div className="mt-3 space-y-2">
        <div className="h-4 w-44 animate-pulse rounded bg-muted" />
        <div className="h-4 w-32 animate-pulse rounded bg-muted" />
        <div className="h-4 w-40 animate-pulse rounded bg-muted" />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border/60 pt-4">
        <div className="space-y-2 text-center">
          <div className="mx-auto h-5 w-12 animate-pulse rounded bg-muted" />
          <div className="mx-auto h-3 w-10 animate-pulse rounded bg-muted" />
        </div>
        <div className="space-y-2 text-center">
          <div className="mx-auto h-5 w-16 animate-pulse rounded bg-muted" />
          <div className="mx-auto h-3 w-10 animate-pulse rounded bg-muted" />
        </div>
        <div className="space-y-2 text-center">
          <div className="mx-auto h-5 w-12 animate-pulse rounded bg-muted" />
          <div className="mx-auto h-3 w-10 animate-pulse rounded bg-muted" />
        </div>
      </div>

      <div className="mt-4 flex justify-end">
        <div className="h-7 w-20 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}

export function CustomerManagement() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isCardLoading, setIsCardLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [verifiedFilter, setVerifiedFilter] = useState<"all" | "member" | "verified" | "unverified">("all");

  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [lastCustomerCount, setLastCustomerCount] = useState(6);

  async function loadCustomers(showRefresh = false) {
    if (showRefresh) {
      setRefreshing(true);
    } else if (!hasLoadedOnce) {
      setIsInitialLoading(true);
    } else {
      setIsCardLoading(true);
    }

    try {
      setError(null);
      const response = await api.customer.list({
        per_page: 60,
      });
      setCustomers(response.data);
      setLastCustomerCount(Math.max(response.data.length, 6));
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal memuat data customer.";
      setError(message);
    } finally {
      setIsInitialLoading(false);
      setIsCardLoading(false);
      setRefreshing(false);
      setHasLoadedOnce(true);
    }
  }

  useEffect(() => {
    void loadCustomers(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verifiedFilter]);

  const filteredCustomers = useMemo(() => {
    return customers.filter((customer) => {
      const matchesFilter =
        verifiedFilter === "all" ||
        (verifiedFilter === "member" && Boolean(customer.user)) ||
        (verifiedFilter === "verified" && customer.is_verified) ||
        (verifiedFilter === "unverified" && !customer.is_verified);

      if (!matchesFilter) {
        return false;
      }

      const query = searchTerm.trim().toLowerCase();
      if (!query) {
        return true;
      }

      return (
        customer.name.toLowerCase().includes(query) ||
        customer.email?.toLowerCase().includes(query) ||
        customer.phone.toLowerCase().includes(query) ||
        customer.code.toLowerCase().includes(query)
      );
    });
  }, [customers, searchTerm, verifiedFilter]);

  const stats = useMemo(() => {
    const totalCustomers = customers.length;
    const verifiedMembers = customers.filter((customer) => customer.is_verified).length;
    const totalRevenue = customers.reduce((sum, customer) => sum + customer.total_spent, 0);

    return { totalCustomers, verifiedMembers, totalRevenue };
  }, [customers]);

  const handleDelete = async (customer: Customer) => {
    const confirmed = window.confirm(`Hapus customer ${customer.name}?`);
    if (!confirmed) return;

    setDeletingId(customer.id);
    try {
      await api.customer.delete(customer.id);
      setCustomers((prev) => prev.filter((item) => item.id !== customer.id));
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal menghapus customer.";
      window.alert(message);
    } finally {
      setDeletingId(null);
    }
  };

  if (isInitialLoading) {
    return <div className="rounded-xl border border-border bg-card p-8 text-muted-foreground">Memuat customer management...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-foreground">Customer Management</h1>
        <p className="mt-1 text-sm text-muted-foreground">Kelola relasi pelanggan, kunjungan, dan loyalitas.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Total Customers</p>
          <p className="mt-2 text-3xl font-semibold text-foreground">{stats.totalCustomers}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Verified Members</p>
          <p className="mt-2 text-3xl font-semibold text-primary">{stats.verifiedMembers}</p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Cari nama, email, telepon, kode member..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="w-full rounded-lg border border-border py-2.5 pl-10 pr-4 text-sm transition focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="w-full min-w-44 sm:w-56">
              <Combobox
                value={verifiedFilter}
                onChange={(value) => setVerifiedFilter(value as "all" | "verified" | "unverified")}
                options={verifiedFilterOptions}
                placeholder="Filter customer"
                searchPlaceholder="Cari filter..."
                emptyMessage="Filter tidak ditemukan."
              />
            </div>

            <button onClick={() => void loadCustomers(true)} className="inline-flex items-center gap-2 rounded-lg border border-border px-2.5 py-1.5 text-sm font-medium text-foreground transition hover:bg-secondary/40">
              <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>{customers.length} customer</span>
          {error ? <span className="font-medium text-destructive">{error}</span> : null}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {isCardLoading ? (
            Array.from({ length: lastCustomerCount }).map((_, idx) => <CustomerCardSkeleton key={`customer-skeleton-${idx}`} />)
          ) : filteredCustomers.length === 0 ? (
            <div className="col-span-full rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">Tidak ada data customer untuk filter saat ini.</div>
          ) : (
            filteredCustomers.map((customer) => (
              <div key={customer.id} className="rounded-xl border border-border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-foreground">{customer.name}</h3>
                    <p className="text-xs text-muted-foreground">#{customer.code}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {customer.user ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                        <UserRound className="h-3.5 w-3.5" />
                        Member
                      </span>
                    ) : null}

                    {customer.is_verified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-medium text-primary">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        Verified
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-secondary/60 px-2.5 py-1 text-xs font-medium text-muted-foreground">Unverified</span>
                    )}
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                  {customer.email ? (
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <span className="truncate">{customer.email}</span>
                    </div>
                  ) : null}
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span>{customer.phone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span>Member sejak {customer.member_since ? new Date(customer.member_since).toLocaleDateString("id-ID") : "-"}</span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border/60 pt-4 text-center">
                  <div>
                    <p className="text-lg font-semibold text-foreground">{customer.total_visits}</p>
                    <p className="text-xs text-muted-foreground">Visits</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-primary">Rp {Math.round(customer.total_spent).toLocaleString("id-ID")}</p>
                    <p className="text-xs text-muted-foreground">Spent</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-primary">{customer.loyalty_points}</p>
                    <p className="text-xs text-muted-foreground">Points</p>
                  </div>
                </div>

                <div className="mt-4 flex justify-end">
                  <button
                    onClick={() => void handleDelete(customer)}
                    disabled={deletingId === customer.id}
                    className="inline-flex items-center gap-1 rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-medium text-destructive transition hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {deletingId === customer.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
