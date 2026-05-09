"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Calendar, Trash2, RefreshCw } from "lucide-react";
import { api, ApiError, Booking, BookingStatus } from "@/src/lib/api";
import { Combobox } from "@/src/app/components/ui/ComboBox";
import { ScrollArea } from "../../components/ui/scroll-area";

const statusOptions: { label: string; value: "all" | BookingStatus }[] = [
  { label: "Semua", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "Confirmed", value: "confirmed" },
  { label: "In Progress", value: "in_progress" },
  { label: "Completed", value: "completed" },
  { label: "Cancelled", value: "cancelled" },
];

function getStatusClass(status: BookingStatus) {
  if (status === "cancelled") return "bg-destructive/10 text-destructive";
  if (status === "pending") return "bg-secondary/60 text-secondary-foreground";
  if (status === "confirmed") return "bg-primary/10 text-primary";
  if (status === "in_progress") return "bg-primary/15 text-primary";
  if (status === "completed") return "bg-primary/20 text-primary";
  return "bg-secondary/60 text-muted-foreground";
}

function SkeletonRow() {
  return (
    <tr className="border-b border-border/60">
      <td className="px-4 py-3">
        <div className="h-5 w-20 animate-pulse rounded bg-muted" />
      </td>
      <td className="px-4 py-3">
        <div className="h-5 w-32 animate-pulse rounded bg-muted" />
      </td>
      <td className="px-4 py-3">
        <div className="h-5 w-28 animate-pulse rounded bg-muted" />
      </td>
      <td className="px-4 py-3">
        <div className="h-5 w-32 animate-pulse rounded bg-muted" />
      </td>
      <td className="px-4 py-3">
        <div className="h-5 w-40 animate-pulse rounded bg-muted" />
      </td>
      <td className="px-4 py-3">
        <div className="h-5 w-20 animate-pulse rounded bg-muted" />
      </td>
      <td className="px-4 py-3 text-right">
        <div className="flex justify-end">
          <div className="h-7 w-20 animate-pulse rounded bg-muted" />
        </div>
      </td>
    </tr>
  );
}

export function BookingManagement() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isTableLoading, setIsTableLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<"all" | BookingStatus>("all");

  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [lastBookingCount, setLastBookingCount] = useState(10);

  async function loadBookings(showRefreshState = false) {
    if (showRefreshState) setRefreshing(true);
    else if (!hasLoadedOnce) setIsInitialLoading(true);
    else setIsTableLoading(true);

    try {
      setError(null);
      const response = await api.booking.list({
        per_page: 50,
        search: searchTerm.trim() || undefined,
        status: selectedStatus === "all" ? undefined : selectedStatus,
      });
      setBookings(response.data);
      setLastBookingCount(Math.max(response.data.length, 10));
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal memuat booking.";
      setError(message);
    } finally {
      setIsInitialLoading(false);
      setIsTableLoading(false);
      setRefreshing(false);
      setHasLoadedOnce(true);
    }
  }

  useEffect(() => {
    loadBookings(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, selectedStatus]);

  const filteredCountText = useMemo(() => {
    if (selectedStatus === "all") return `${bookings.length} booking`;
    return `${bookings.length} booking (${selectedStatus})`;
  }, [bookings.length, selectedStatus]);

  const handleDeleteBooking = async (bookingId: number, bookingNumber: string) => {
    const confirmed = window.confirm(`Hapus booking #${bookingNumber}?`);
    if (!confirmed) return;

    setDeletingId(bookingId);
    try {
      await api.booking.delete(bookingId);
      setBookings((prev) => prev.filter((booking) => booking.id !== bookingId));
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal menghapus booking.";
      window.alert(message);
    } finally {
      setDeletingId(null);
    }
  };

  const tableLoadingRow = isInitialLoading || isTableLoading;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-semibold text-foreground">Booking Management</h2>
        <p className="mt-1 text-sm text-muted-foreground">Kelola booking dan status janji pelanggan.</p>
      </div>

      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Cari nomor booking, customer, barber..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="w-full rounded-lg border border-border py-2.5 pl-10 pr-4 text-sm transition focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="w-full min-w-44 sm:w-56">
              <Combobox
                value={selectedStatus}
                onChange={(value) => setSelectedStatus(value as "all" | BookingStatus)}
                options={statusOptions}
                placeholder="Filter status"
                searchPlaceholder="Cari status..."
                emptyMessage="Status tidak ditemukan."
              />
            </div>

            <button onClick={() => loadBookings(true)} className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm font-medium text-foreground transition hover:bg-secondary/40">
              <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>{filteredCountText}</span>
          {error ? <span className="font-medium text-destructive">{error}</span> : null}
        </div>
        <ScrollArea className="h-112">
          <table className="min-w-full">
            <thead>
              <tr className="sticky z-10 top-0 bg-card border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3">No. Booking</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Barber</th>
                <th className="px-4 py-3">Layanan</th>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {tableLoadingRow ? (
                Array.from({ length: lastBookingCount }).map((_, idx) => <SkeletonRow key={`skeleton-${idx}`} />)
              ) : bookings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    Tidak ada booking untuk filter saat ini.
                  </td>
                </tr>
              ) : (
                bookings.map((booking) => (
                  <tr key={booking.id} className="border-b border-border/60 text-sm text-foreground">
                    <td className="px-4 py-3 font-semibold text-foreground">#{booking.booking_number}</td>
                    <td className="px-4 py-3">{booking.customer?.name ?? "-"}</td>
                    <td className="px-4 py-3">{booking.barber?.display_name ?? "-"}</td>
                    <td className="px-4 py-3">{booking.service?.name ?? "-"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span>
                          {new Date(booking.schedule_at).toLocaleString("id-ID", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusClass(booking.status)}`}>{booking.status}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDeleteBooking(booking.id, booking.booking_number)}
                        disabled={deletingId === booking.id}
                        className="inline-flex items-center gap-1 rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-medium text-destructive transition hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {deletingId === booking.id ? "Deleting..." : "Delete"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </ScrollArea>
      </div>
    </div>
  );
}
