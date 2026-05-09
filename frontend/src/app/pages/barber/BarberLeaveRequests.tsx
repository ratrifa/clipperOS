"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Calendar as CalendarIcon, CalendarClock, Plus, RefreshCw, Trash2 } from "lucide-react";
import { api, ApiError, type BarberLeaveRequest, getAuthSession, onSessionChange, type User as AuthUser } from "@/src/lib/api";
import { Badge } from "@/src/app/components/ui/badge";
import { Button } from "@/src/app/components/ui/Button";
import { Calendar } from "@/src/app/components/ui/calendar";
import { Card } from "@/src/app/components/ui/Card";
import { Label } from "@/src/app/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/src/app/components/ui/popover";
import { Textarea } from "@/src/app/components/ui/textarea";
import { formatDateInputWib, formatDateLabelWib, getWibTodayInput, parseDateInputWib } from "@/src/app/lib/wib-date";

function toDateInput(date: Date): string {
  return formatDateInputWib(date);
}

function parseDateInput(value: string): Date | undefined {
  return parseDateInputWib(value);
}

function formatDateLabel(value: string): string {
  return formatDateLabelWib(value, "id-ID");
}

function toStatusLabel(status: BarberLeaveRequest["status"]): string {
  if (status === "approved") {
    return "Disetujui";
  }

  if (status === "rejected") {
    return "Ditolak";
  }

  return "Menunggu";
}

function toStatusVariant(status: BarberLeaveRequest["status"]): "default" | "secondary" | "destructive" {
  if (status === "approved") {
    return "default";
  }

  if (status === "rejected") {
    return "destructive";
  }

  return "secondary";
}

function toApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return Object.values(error.errors)[0]?.[0] ?? error.message;
  }

  return fallback;
}

function DatePickerField({ value, onChange, disabled }: { value: string; onChange: (value: string) => void; disabled?: boolean }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="w-full justify-between" disabled={disabled}>
          <span className={value ? "text-foreground" : "text-muted-foreground"}>{formatDateLabel(value)}</span>
          <CalendarIcon className="size-4 text-primary" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" selected={parseDateInput(value)} onSelect={(selectedDate) => onChange(selectedDate ? toDateInput(selectedDate) : "")} initialFocus />
      </PopoverContent>
    </Popover>
  );
}

export function BarberLeaveRequests() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [leaveRequests, setLeaveRequests] = useState<BarberLeaveRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [form, setForm] = useState({
    startDate: getWibTodayInput(),
    endDate: getWibTodayInput(),
    reason: "",
  });

  useEffect(() => {
    const sync = (): void => {
      const session = getAuthSession();
      setCurrentUser(session?.user ?? null);
    };

    sync();
    return onSessionChange(sync);
  }, []);

  const barberId = currentUser?.barber?.id ?? null;

  const requestStats = useMemo(() => {
    const pending = leaveRequests.filter((item) => item.status === "pending").length;
    const approved = leaveRequests.filter((item) => item.status === "approved").length;
    const rejected = leaveRequests.filter((item) => item.status === "rejected").length;

    return { pending, approved, rejected };
  }, [leaveRequests]);

  async function loadLeaveRequests(showRefresh = false): Promise<void> {
    if (!barberId) {
      setLeaveRequests([]);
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
      const response = await api.barberPortal.leaveRequestList({ per_page: 100 });
      setLeaveRequests(response.data);
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal memuat data request cuti."));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    void loadLeaveRequests(false);
  }, [barberId]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    if (!barberId) {
      setErrorMessage("Profil barber tidak ditemukan untuk akun saat ini.");
      return;
    }

    if (form.endDate < form.startDate) {
      setErrorMessage("Tanggal akhir cuti harus lebih besar atau sama dengan tanggal mulai.");
      return;
    }

    setIsSubmitting(true);

    try {
      setErrorMessage(null);
      const response = await api.barberPortal.createLeaveRequest({
        start_date: form.startDate,
        end_date: form.endDate,
        reason: form.reason.trim() || null,
      });

      setLeaveRequests((prev) => [response.data, ...prev]);
      setForm((prev) => ({ ...prev, reason: "" }));
      setSuccessMessage("Request cuti berhasil diajukan.");
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal mengajukan request cuti."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (request: BarberLeaveRequest): Promise<void> => {
    const confirmed = window.confirm("Hapus request cuti ini?");
    if (!confirmed) {
      return;
    }

    setDeletingId(request.id);

    try {
      setErrorMessage(null);
      await api.barberPortal.deleteLeaveRequest(request.id);
      setLeaveRequests((prev) => prev.filter((item) => item.id !== request.id));
      setSuccessMessage("Request cuti berhasil dihapus.");
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal menghapus request cuti."));
    } finally {
      setDeletingId(null);
    }
  };

  if (!currentUser) {
    return (
      <Card>
        <h1 className="mb-2 text-2xl font-bold">Request Cuti</h1>
        <p className="text-muted-foreground">Silakan login sebagai barber untuk mengakses halaman ini.</p>
      </Card>
    );
  }

  if (currentUser.role !== "barber") {
    return (
      <Card>
        <h1 className="mb-2 text-2xl font-bold">Request Cuti</h1>
        <p className="text-muted-foreground">Halaman ini hanya tersedia untuk akun barber.</p>
      </Card>
    );
  }

  if (!barberId) {
    return (
      <Card>
        <h1 className="mb-2 text-2xl font-bold">Request Cuti</h1>
        <p className="text-muted-foreground">Profil barber tidak ditemukan pada akun ini.</p>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card>
        <p className="text-muted-foreground">Memuat request cuti...</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Request Cuti</h1>
          <p className="text-muted-foreground">Ajukan jadwal cuti dan pantau status persetujuan.</p>
        </div>

        {/* <Button type="button" variant="outline" onClick={() => void loadLeaveRequests(true)}>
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

      {successMessage ? (
        <Card className="border-primary/30 bg-primary/10 text-primary">
          <div className="flex items-start gap-2 text-sm">
            <CalendarClock className="mt-0.5 size-4" />
            <span>{successMessage}</span>
          </div>
        </Card>
      ) : null}

      {/* <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-muted-foreground">Menunggu</p>
          <p className="mt-1 text-3xl font-bold">{requestStats.pending}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted-foreground">Disetujui</p>
          <p className="mt-1 text-3xl font-bold text-primary">{requestStats.approved}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted-foreground">Ditolak</p>
          <p className="mt-1 text-3xl font-bold text-destructive">{requestStats.rejected}</p>
        </Card>
      </div> */}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1.5fr]">
        <Card>
          <h2 className="text-xl font-semibold">Ajukan Cuti</h2>
          <form className="mt-5 space-y-4" onSubmit={(event) => void handleSubmit(event)}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tanggal Mulai</Label>
                <DatePickerField value={form.startDate} onChange={(value) => setForm((prev) => ({ ...prev, startDate: value }))} disabled={isSubmitting} />
              </div>
              <div className="space-y-1.5">
                <Label>Tanggal Selesai</Label>
                <DatePickerField value={form.endDate} onChange={(value) => setForm((prev) => ({ ...prev, endDate: value }))} disabled={isSubmitting} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="leave-reason">Alasan</Label>
              <Textarea
                id="leave-reason"
                rows={5}
                placeholder="Contoh: Keperluan keluarga / urusan kesehatan / libur tahunan"
                value={form.reason}
                onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))}
                disabled={isSubmitting}
              />
            </div>

            <Button type="submit" disabled={isSubmitting} className="w-full">
              <Plus className="size-4" />
              {isSubmitting ? "Mengajukan..." : "Ajukan Cuti"}
            </Button>
          </form>
        </Card>

        <Card>
          <h2 className="text-xl font-semibold">Riwayat Request</h2>
          <div className="mt-5 space-y-3">
            {leaveRequests.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">Belum ada request cuti.</div>
            ) : (
              leaveRequests.map((request) => (
                <div key={request.id} className="rounded-xl border border-border p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">
                        {new Date(request.start_date).toLocaleDateString("id-ID")} - {new Date(request.end_date).toLocaleDateString("id-ID")}
                      </p>
                      <p className="mt-1 text-sm text-foreground">{request.reason?.trim() ? request.reason : "Tanpa alasan"}</p>
                      <p className="mt-2 text-xs text-muted-foreground">Diajukan: {request.requested_at ? new Date(request.requested_at).toLocaleDateString("id-ID") : "-"}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge variant={toStatusVariant(request.status)}>{toStatusLabel(request.status)}</Badge>
                      {request.status === "pending" ? (
                        <Button type="button" variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10" onClick={() => void handleDelete(request)} disabled={deletingId === request.id}>
                          <Trash2 className="size-4" />
                          {deletingId === request.id ? "Menghapus..." : "Hapus"}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
