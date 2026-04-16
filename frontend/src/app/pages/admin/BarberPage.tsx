"use client";

import { useEffect, useMemo, useState } from "react";
import { Calendar as CalendarIcon, CalendarClock, ClipboardList, DollarSign, Download, Plus, RefreshCw, Scissors, ShieldCheck, Star, Trash2, UserPlus, Users } from "lucide-react";
import { api, ApiError, type Barber, type BarberCommission, type BarberLeaveRequest, type BarberReview, type BarberScheduleOverride, type BarberWorkSchedule, type Booking, type Sale, type Service } from "@/src/lib/api";
import { Button } from "@/src/app/components/ui/Button";
import { Calendar } from "@/src/app/components/ui/calendar";
import { Checkbox } from "@/src/app/components/ui/checkbox";
import { Combobox } from "@/src/app/components/ui/ComboBox";
import { Input } from "@/src/app/components/ui/Input";
import { Label } from "@/src/app/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/src/app/components/ui/popover";

type BarberTab = "accounts" | "leave" | "performance" | "schedule" | "reviews" | "compensation";
type CommissionMode = "percent" | "fixed";

const TABS: Array<{ key: BarberTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: "accounts", label: "Akun Barber", icon: UserPlus },
  { key: "leave", label: "Request Cuti", icon: CalendarClock },
  { key: "performance", label: "Performa", icon: Star },
  { key: "schedule", label: "Jam Kerja", icon: ClipboardList },
  { key: "reviews", label: "Review & Feedback", icon: ShieldCheck },
  { key: "compensation", label: "Komisi / Gaji", icon: DollarSign },
];

const WEEK_DAYS: Array<{ day: number; label: string }> = [
  { day: 1, label: "Monday" },
  { day: 2, label: "Tuesday" },
  { day: 3, label: "Wednesday" },
  { day: 4, label: "Thursday" },
  { day: 5, label: "Friday" },
  { day: 6, label: "Saturday" },
  { day: 7, label: "Sunday" },
];

const RATING_OPTIONS = [
  { value: "5", label: "5" },
  { value: "4", label: "4" },
  { value: "3", label: "3" },
  { value: "2", label: "2" },
  { value: "1", label: "1" },
];

const REVIEW_FILTER_RATING_OPTIONS = [{ value: "all", label: "Semua rating" }, ...RATING_OPTIONS];

const EXPORT_PERIOD_OPTIONS = [
  { value: "weekly", label: "Mingguan" },
  { value: "monthly", label: "Bulanan" },
];

const COMMISSION_MODE_OPTIONS = [
  { value: "percent", label: "Percent (%)" },
  { value: "fixed", label: "Fixed (Rp)" },
];

function toDateInput(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseDateInput(value: string): Date | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function formatDateLabel(value: string): string {
  const parsed = parseDateInput(value);
  if (!parsed) {
    return "Pilih tanggal";
  }

  return parsed.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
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

function getIsoWeek(date: Date): number {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  return Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function toApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return Object.values(error.errors)[0]?.[0] ?? error.message;
  }

  return fallback;
}

function toDefaultWeeklySchedule(): BarberWorkSchedule[] {
  return WEEK_DAYS.map((item) => ({
    day_of_week: item.day,
    is_off: false,
    start_time: "09:00:00",
    end_time: "19:00:00",
  }));
}

export function BarberPage() {
  const [activeTab, setActiveTab] = useState<BarberTab>("accounts");
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<BarberLeaveRequest[]>([]);
  const [reviews, setReviews] = useState<BarberReview[]>([]);

  const [weeklySchedule, setWeeklySchedule] = useState<BarberWorkSchedule[]>(toDefaultWeeklySchedule());
  const [scheduleOverrides, setScheduleOverrides] = useState<BarberScheduleOverride[]>([]);
  const [commissionRules, setCommissionRules] = useState<BarberCommission[]>([]);

  const [selectedBarberId, setSelectedBarberId] = useState<number | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSavingBarber, setIsSavingBarber] = useState(false);
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);
  const [isSavingCommission, setIsSavingCommission] = useState(false);
  const [deletingBarberId, setDeletingBarberId] = useState<number | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [barberForm, setBarberForm] = useState({
    displayName: "",
    phone: "",
    email: "",
    password: "",
    bio: "",
  });

  const [leaveForm, setLeaveForm] = useState({
    barberId: "",
    startDate: toDateInput(new Date()),
    endDate: toDateInput(new Date()),
    reason: "",
  });

  const [overrideForm, setOverrideForm] = useState({
    date: toDateInput(new Date()),
    isOff: false,
    startTime: "09:00",
    endTime: "19:00",
    note: "",
  });

  const [reviewForm, setReviewForm] = useState({
    barberId: "",
    customerName: "",
    rating: "5",
    comment: "",
  });

  const [reviewFilter, setReviewFilter] = useState({
    barberId: "all",
    rating: "all",
  });

  const [exportPeriod, setExportPeriod] = useState<"weekly" | "monthly">("weekly");

  const selectedBarber = useMemo(() => {
    if (!selectedBarberId) {
      return null;
    }

    return barbers.find((barber) => barber.id === selectedBarberId) ?? null;
  }, [barbers, selectedBarberId]);

  const barberOptions = useMemo(() => barbers.map((barber) => ({ value: String(barber.id), label: barber.display_name })), [barbers]);

  const todayOnLeaveCount = useMemo(() => {
    const today = toDateInput(new Date());
    const barberIds = new Set<number>();

    leaveRequests
      .filter((request) => request.status === "approved")
      .forEach((request) => {
        if (request.start_date <= today && request.end_date >= today) {
          barberIds.add(request.barber_id);
        }
      });

    return barberIds.size;
  }, [leaveRequests]);

  const performanceByBarber = useMemo(() => {
    const map = new Map<number, { totalBookings: number; totalRevenue: number; avgRating: number; customerCount: number; repeatRate: number }>();

    barbers.forEach((barber) => {
      const completedBookings = bookings.filter((booking) => booking.barber?.id === barber.id && booking.status === "completed");
      const paidSales = sales.filter((sale) => sale.barber?.id === barber.id && sale.status === "paid");
      const barberReviews = reviews.filter((review) => review.barber_id === barber.id);

      const customerVisitCounter = new Map<number, number>();
      completedBookings.forEach((booking) => {
        const customerId = booking.customer?.id;
        if (!customerId) {
          return;
        }

        customerVisitCounter.set(customerId, (customerVisitCounter.get(customerId) ?? 0) + 1);
      });

      const customerCount = customerVisitCounter.size;
      const repeatCount = Array.from(customerVisitCounter.values()).filter((value) => value > 1).length;

      const avgRating = barberReviews.length > 0 ? barberReviews.reduce((sum, review) => sum + Number(review.rating), 0) / barberReviews.length : barber.rating;

      map.set(barber.id, {
        totalBookings: completedBookings.length,
        totalRevenue: paidSales.reduce((sum, sale) => sum + sale.total, 0),
        avgRating,
        customerCount,
        repeatRate: customerCount > 0 ? (repeatCount / customerCount) * 100 : 0,
      });
    });

    return map;
  }, [barbers, bookings, reviews, sales]);

  const filteredReviews = useMemo(() => {
    return reviews
      .filter((review) => {
        const byBarber = reviewFilter.barberId === "all" || review.barber_id === Number(reviewFilter.barberId);
        const byRating = reviewFilter.rating === "all" || Number(review.rating) === Number(reviewFilter.rating);
        return byBarber && byRating;
      })
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  }, [reviewFilter, reviews]);

  const compensationRows = useMemo(() => {
    if (!selectedBarber) {
      return [] as Array<{ serviceId: number; serviceName: string; mode: CommissionMode; value: number; totalCommission: number }>;
    }

    const completedBookings = bookings.filter((booking) => booking.status === "completed" && booking.barber?.id === selectedBarber.id);

    return services.map((service) => {
      const rule = commissionRules.find((item) => item.service_id === service.id) ?? ({ id: 0, barber_id: selectedBarber.id, service_id: service.id, mode: "percent", value: 10 } as BarberCommission);

      const matchingBookings = completedBookings.filter((booking) => booking.service?.id === service.id);
      const bookingRevenue = matchingBookings.reduce((sum, booking) => sum + booking.price, 0);
      const totalCommission = rule.mode === "percent" ? bookingRevenue * (Number(rule.value) / 100) : matchingBookings.length * Number(rule.value);

      return {
        serviceId: service.id,
        serviceName: service.name,
        mode: rule.mode,
        value: Number(rule.value),
        totalCommission,
      };
    });
  }, [bookings, commissionRules, selectedBarber, services]);

  const compensationSummary = useMemo(() => {
    if (!selectedBarber) {
      return { totalCommission: 0, totalRevenue: 0 };
    }

    const totalCommission = compensationRows.reduce((sum, row) => sum + row.totalCommission, 0);
    const totalRevenue = sales.filter((sale) => sale.status === "paid" && sale.barber?.id === selectedBarber.id).reduce((sum, sale) => sum + sale.total, 0);

    return { totalCommission, totalRevenue };
  }, [compensationRows, sales, selectedBarber]);

  async function loadBarberDetails(barberId: number): Promise<void> {
    try {
      const [scheduleResponse, commissionResponse] = await Promise.all([api.barberSchedule.show(barberId), api.barberCommission.list(barberId)]);

      setWeeklySchedule(scheduleResponse.data.weekly.length > 0 ? [...scheduleResponse.data.weekly].sort((a, b) => a.day_of_week - b.day_of_week) : toDefaultWeeklySchedule());
      setScheduleOverrides(scheduleResponse.data.overrides);
      setCommissionRules(commissionResponse.data);
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal memuat detail jadwal/komisi barber."));
    }
  }

  async function loadAll(showRefresh = false): Promise<void> {
    if (showRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      setErrorMessage(null);
      const [barberResponse, bookingResponse, saleResponse, serviceResponse, leaveResponse, reviewResponse] = await Promise.all([
        api.barber.list({ per_page: 100 }),
        api.booking.list({ per_page: 300 }),
        api.sale.list({ per_page: 300 }),
        api.service.list({ per_page: 100 }),
        api.barberLeaveRequest.list({ per_page: 300 }),
        api.barberReview.list({ per_page: 300 }),
      ]);

      const sortedBarbers = [...barberResponse.data].sort((a, b) => a.display_name.localeCompare(b.display_name));
      setBarbers(sortedBarbers);
      setBookings(bookingResponse.data);
      setSales(saleResponse.data);
      setServices(serviceResponse.data);
      setLeaveRequests(leaveResponse.data);
      setReviews(reviewResponse.data);

      setSelectedBarberId((current) => {
        if (current && sortedBarbers.some((barber) => barber.id === current)) {
          return current;
        }

        return sortedBarbers[0]?.id ?? null;
      });
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal memuat data barber management."));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    void loadAll(false);
  }, []);

  useEffect(() => {
    if (!selectedBarberId) {
      setWeeklySchedule(toDefaultWeeklySchedule());
      setScheduleOverrides([]);
      setCommissionRules([]);
      return;
    }

    void loadBarberDetails(selectedBarberId);
  }, [selectedBarberId]);

  const handleCreateBarber = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    if (!barberForm.displayName.trim()) {
      setErrorMessage("Nama barber wajib diisi.");
      return;
    }

    if (!barberForm.email.trim()) {
      setErrorMessage("Email login barber wajib diisi.");
      return;
    }

    if (barberForm.password.length < 8) {
      setErrorMessage("Password minimal 8 karakter.");
      return;
    }

    setIsSavingBarber(true);

    try {
      setErrorMessage(null);
      const response = await api.barber.create({
        display_name: barberForm.displayName.trim(),
        phone: barberForm.phone.trim() || null,
        bio: barberForm.bio.trim() || null,
        email: barberForm.email.trim(),
        password: barberForm.password,
        is_available: true,
        is_active: true,
      });

      const nextBarbers = [...barbers, response.data].sort((a, b) => a.display_name.localeCompare(b.display_name));
      setBarbers(nextBarbers);
      setSelectedBarberId(response.data.id);
      setSuccessMessage("Akun barber berhasil dibuat.");
      setBarberForm({ displayName: "", phone: "", email: "", password: "", bio: "" });
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal membuat akun barber."));
    } finally {
      setIsSavingBarber(false);
    }
  };

  const handleDeleteBarber = async (barber: Barber): Promise<void> => {
    const confirmed = window.confirm(`Hapus akun barber ${barber.display_name}?`);
    if (!confirmed) {
      return;
    }

    setDeletingBarberId(barber.id);

    try {
      setErrorMessage(null);
      await api.barber.delete(barber.id);
      const nextBarbers = barbers.filter((item) => item.id !== barber.id);
      setBarbers(nextBarbers);
      setSuccessMessage("Akun barber berhasil dihapus.");

      if (selectedBarberId === barber.id) {
        setSelectedBarberId(nextBarbers[0]?.id ?? null);
      }
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal menghapus akun barber."));
    } finally {
      setDeletingBarberId(null);
    }
  };

  const handleToggleAvailability = async (barber: Barber): Promise<void> => {
    try {
      const response = await api.barber.update(barber.id, {
        is_available: !barber.is_available,
      });

      setBarbers((prev) => prev.map((item) => (item.id === barber.id ? response.data : item)));
      setSuccessMessage(`Ketersediaan ${barber.display_name} diperbarui.`);
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal memperbarui ketersediaan barber."));
    }
  };

  const handleToggleAccount = async (barber: Barber): Promise<void> => {
    const nextActive = !(barber.user?.is_active ?? true);

    try {
      const response = await api.barber.update(barber.id, {
        is_active: nextActive,
      });

      setBarbers((prev) => prev.map((item) => (item.id === barber.id ? response.data : item)));
      setSuccessMessage(`Status akun ${barber.display_name} diperbarui.`);
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal memperbarui status akun barber."));
    }
  };

  const handleCreateLeaveRequest = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    if (!leaveForm.barberId) {
      setErrorMessage("Pilih barber untuk request cuti.");
      return;
    }

    if (leaveForm.endDate < leaveForm.startDate) {
      setErrorMessage("Tanggal akhir cuti harus lebih besar atau sama dengan tanggal mulai.");
      return;
    }

    try {
      const response = await api.barberLeaveRequest.create({
        barber_id: Number(leaveForm.barberId),
        start_date: leaveForm.startDate,
        end_date: leaveForm.endDate,
        reason: leaveForm.reason.trim() || null,
      });

      setLeaveRequests((prev) => [response.data, ...prev]);
      setSuccessMessage("Request cuti berhasil dibuat.");
      setLeaveForm((prev) => ({ ...prev, reason: "" }));
      await loadAll(true);
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal membuat request cuti."));
    }
  };

  const handleReviewLeave = async (leaveRequest: BarberLeaveRequest, status: "approved" | "rejected"): Promise<void> => {
    try {
      const response = await api.barberLeaveRequest.update(leaveRequest.id, { status });
      setLeaveRequests((prev) => prev.map((item) => (item.id === leaveRequest.id ? response.data : item)));
      setSuccessMessage(status === "approved" ? "Request cuti disetujui." : "Request cuti ditolak.");
      await loadAll(true);
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal mereview request cuti."));
    }
  };

  const handleWeeklyFieldChange = (dayOfWeek: number, patch: Partial<BarberWorkSchedule>): void => {
    setWeeklySchedule((prev) => prev.map((item) => (item.day_of_week === dayOfWeek ? { ...item, ...patch } : item)));
  };

  const handleSaveWeeklySchedule = async (): Promise<void> => {
    if (!selectedBarberId) {
      return;
    }

    setIsSavingSchedule(true);

    try {
      await api.barberSchedule.updateWeekly(
        selectedBarberId,
        weeklySchedule.map((item) => ({
          day_of_week: item.day_of_week,
          is_off: item.is_off,
          start_time: item.is_off ? null : item.start_time,
          end_time: item.is_off ? null : item.end_time,
        })),
      );

      setSuccessMessage("Jadwal mingguan berhasil disimpan.");
      await loadBarberDetails(selectedBarberId);
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal menyimpan jadwal mingguan."));
    } finally {
      setIsSavingSchedule(false);
    }
  };

  const handleAddOverride = async (): Promise<void> => {
    if (!selectedBarberId) {
      return;
    }

    try {
      const response = await api.barberSchedule.upsertOverride(selectedBarberId, {
        date: overrideForm.date,
        is_off: overrideForm.isOff,
        start_time: overrideForm.isOff ? null : `${overrideForm.startTime}:00`,
        end_time: overrideForm.isOff ? null : `${overrideForm.endTime}:00`,
        note: overrideForm.note.trim() || null,
      });

      setScheduleOverrides((prev) => {
        const withoutCurrent = prev.filter((item) => item.id !== response.data.id);
        return [...withoutCurrent, response.data].sort((a, b) => (a.date > b.date ? 1 : -1));
      });

      setOverrideForm({
        date: toDateInput(new Date()),
        isOff: false,
        startTime: "09:00",
        endTime: "19:00",
        note: "",
      });
      setSuccessMessage("Override jadwal berhasil disimpan.");
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal menyimpan override jadwal."));
    }
  };

  const handleDeleteOverride = async (overrideId: number): Promise<void> => {
    try {
      await api.barberSchedule.deleteOverride(overrideId);
      setScheduleOverrides((prev) => prev.filter((item) => item.id !== overrideId));
      setSuccessMessage("Override jadwal berhasil dihapus.");
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal menghapus override jadwal."));
    }
  };

  const handleCreateReview = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    if (!reviewForm.barberId) {
      setErrorMessage("Pilih barber untuk feedback.");
      return;
    }

    if (!reviewForm.comment.trim()) {
      setErrorMessage("Komentar feedback tidak boleh kosong.");
      return;
    }

    try {
      const response = await api.barberReview.create({
        barber_id: Number(reviewForm.barberId),
        customer_name: reviewForm.customerName.trim() || null,
        rating: Number(reviewForm.rating),
        comment: reviewForm.comment.trim(),
      });

      setReviews((prev) => [response.data, ...prev]);
      setReviewForm({
        barberId: reviewForm.barberId,
        customerName: "",
        rating: "5",
        comment: "",
      });
      setSuccessMessage("Feedback barber berhasil disimpan.");
      await loadAll(true);
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal menyimpan feedback barber."));
    }
  };

  const handleCommissionChange = (serviceId: number, patch: Partial<BarberCommission>): void => {
    if (!selectedBarberId) {
      return;
    }

    setCommissionRules((prev) => {
      const existing = prev.find((item) => item.service_id === serviceId);
      if (!existing) {
        return [
          ...prev,
          {
            id: 0,
            barber_id: selectedBarberId,
            service_id: serviceId,
            mode: "percent",
            value: 10,
            ...patch,
          } as BarberCommission,
        ].sort((a, b) => a.service_id - b.service_id);
      }

      return prev.map((item) => (item.service_id === serviceId ? { ...item, ...patch } : item));
    });
  };

  const handleSaveCommissions = async (): Promise<void> => {
    if (!selectedBarberId) {
      return;
    }

    setIsSavingCommission(true);

    try {
      const payload = services.map((service) => {
        const current = commissionRules.find((item) => item.service_id === service.id);
        return {
          service_id: service.id,
          mode: (current?.mode ?? "percent") as CommissionMode,
          value: Number(current?.value ?? 10),
        };
      });

      const response = await api.barberCommission.upsert(selectedBarberId, payload);
      setCommissionRules(response.data);
      setSuccessMessage("Rule komisi berhasil disimpan.");
    } catch (error) {
      setErrorMessage(toApiErrorMessage(error, "Gagal menyimpan rule komisi."));
    } finally {
      setIsSavingCommission(false);
    }
  };

  const exportCompensationReport = (): void => {
    if (!selectedBarber) {
      return;
    }

    const completedBookings = bookings.filter((booking) => booking.status === "completed" && booking.barber?.id === selectedBarber.id);

    const grouped = new Map<string, { totalBookings: number; totalRevenue: number; totalCommission: number }>();

    completedBookings.forEach((booking) => {
      const date = new Date(booking.schedule_at);
      const period = exportPeriod === "weekly" ? `${date.getUTCFullYear()}-W${String(getIsoWeek(date)).padStart(2, "0")}` : `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;

      const current = grouped.get(period) ?? { totalBookings: 0, totalRevenue: 0, totalCommission: 0 };
      const rule = commissionRules.find((item) => item.service_id === booking.service?.id);
      const commission = rule ? (rule.mode === "percent" ? booking.price * (Number(rule.value) / 100) : Number(rule.value)) : 0;

      grouped.set(period, {
        totalBookings: current.totalBookings + 1,
        totalRevenue: current.totalRevenue + booking.price,
        totalCommission: current.totalCommission + commission,
      });
    });

    const csvRows = [
      "period,total_bookings,total_revenue,total_commission",
      ...Array.from(grouped.entries())
        .sort(([a], [b]) => (a > b ? 1 : -1))
        .map(([period, value]) => `${period},${value.totalBookings},${value.totalRevenue.toFixed(2)},${value.totalCommission.toFixed(2)}`),
    ];

    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `barber-compensation-${selectedBarber.display_name}-${exportPeriod}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return <div className="rounded-xl border border-border bg-card p-8 text-muted-foreground">Memuat barber management...</div>;
  }

  const selectedPerformance = selectedBarber ? performanceByBarber.get(selectedBarber.id) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-foreground">Barber Management</h1>
          <p className="mt-1 text-sm text-muted-foreground">Kelola akun barber, request cuti, jadwal, review, dan komisi dari satu halaman.</p>
        </div>

        <button onClick={() => void loadAll(true)} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-foreground transition hover:bg-secondary/40">
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {errorMessage ? <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{errorMessage}</div> : null}
      {successMessage ? <div className="rounded-lg border border-primary/30 bg-primary/10 p-3 text-sm text-primary">{successMessage}</div> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Total Barber</p>
          <p className="mt-2 text-3xl font-semibold text-foreground">{barbers.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Barber Aktif</p>
          <p className="mt-2 text-3xl font-semibold text-primary">{barbers.filter((barber) => barber.user?.is_active ?? true).length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Cuti Hari Ini</p>
          <p className="mt-2 text-3xl font-semibold text-foreground">{todayOnLeaveCount}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Booking Selesai</p>
          <p className="mt-2 text-3xl font-semibold text-foreground">{bookings.filter((booking) => booking.status === "completed").length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Revenue Barber</p>
          <p className="mt-2 text-3xl font-semibold text-primary">Rp {Math.round(sales.filter((sale) => sale.status === "paid").reduce((sum, sale) => sum + sale.total, 0)).toLocaleString("id-ID")}</p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-6">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active ? "bg-primary text-primary-foreground" : "border border-border text-foreground hover:bg-secondary/50"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === "accounts" ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1.5fr]">
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-foreground">Buat Akun Barber</h2>
            <form className="mt-5 space-y-4" onSubmit={(event) => void handleCreateBarber(event)}>
              <Input label="Nama barber" type="text" placeholder="Nama barber" value={barberForm.displayName} onChange={(event) => setBarberForm((prev) => ({ ...prev, displayName: event.target.value }))} required />
              <Input label="Nomor telepon" type="text" placeholder="Nomor telepon" value={barberForm.phone} onChange={(event) => setBarberForm((prev) => ({ ...prev, phone: event.target.value }))} />
              <Input label="Email login" type="email" placeholder="Email login" value={barberForm.email} onChange={(event) => setBarberForm((prev) => ({ ...prev, email: event.target.value }))} required />
              <Input label="Password" type="password" placeholder="Password minimal 8 karakter" value={barberForm.password} onChange={(event) => setBarberForm((prev) => ({ ...prev, password: event.target.value }))} required />
              <textarea
                rows={3}
                placeholder="Bio"
                value={barberForm.bio}
                onChange={(event) => setBarberForm((prev) => ({ ...prev, bio: event.target.value }))}
                className="w-full rounded-lg border border-border px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
              />
              <Button type="submit" disabled={isSavingBarber} className="w-full">
                <Plus className="h-4 w-4" />
                {isSavingBarber ? "Menyimpan..." : "Buat Akun Barber"}
              </Button>
            </form>
          </div>

          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-foreground">Daftar Barber</h2>
            <div className="mt-5 space-y-3">
              {barbers.map((barber) => (
                <div key={barber.id} className="rounded-xl border border-border p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-foreground">{barber.display_name}</h3>
                        <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">{barber.code}</span>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{barber.phone ?? "No phone"}</p>
                    </div>

                    <div className="grid gap-2 sm:w-[220px]">
                      <button type="button" onClick={() => void handleToggleAvailability(barber)} className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-foreground transition hover:bg-secondary/50">
                        {barber.is_available ? "Set Unavailable" : "Set Available"}
                      </button>
                      <button type="button" onClick={() => void handleToggleAccount(barber)} className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-foreground transition hover:bg-secondary/50">
                        {(barber.user?.is_active ?? true) ? "Nonaktifkan Akun" : "Aktifkan Akun"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteBarber(barber)}
                        disabled={deletingBarberId === barber.id}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-destructive/30 px-3 py-2 text-xs font-medium text-destructive transition hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {deletingBarberId === barber.id ? "Deleting..." : "Hapus Akun"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {activeTab === "leave" ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1.5fr]">
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-foreground">Input Request Cuti</h2>
            <form className="mt-5 space-y-4" onSubmit={(event) => void handleCreateLeaveRequest(event)}>
              <div className="space-y-1.5">
                <Label>Barber</Label>
                <Combobox
                  value={leaveForm.barberId}
                  onChange={(value) => setLeaveForm((prev) => ({ ...prev, barberId: value }))}
                  options={barberOptions}
                  placeholder="Pilih barber"
                  searchPlaceholder="Cari barber..."
                  emptyMessage="Barber tidak ditemukan."
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <DatePickerField value={leaveForm.startDate} onChange={(value) => setLeaveForm((prev) => ({ ...prev, startDate: value }))} />
                <DatePickerField value={leaveForm.endDate} onChange={(value) => setLeaveForm((prev) => ({ ...prev, endDate: value }))} />
              </div>
              <textarea
                rows={3}
                placeholder="Alasan cuti"
                value={leaveForm.reason}
                onChange={(event) => setLeaveForm((prev) => ({ ...prev, reason: event.target.value }))}
                className="w-full rounded-lg border border-border px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
              />
              <Button type="submit" className="w-full">
                <CalendarClock className="h-4 w-4" />
                Tambah Request Cuti
              </Button>
            </form>
          </div>

          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-foreground">Review Request Cuti</h2>
            <div className="mt-5 space-y-3">
              {leaveRequests.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">Belum ada request cuti.</div>
              ) : (
                leaveRequests.map((request) => {
                  const barber = barbers.find((item) => item.id === request.barber_id);
                  return (
                    <div key={request.id} className="rounded-xl border border-border p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <h3 className="font-semibold text-foreground">{barber?.display_name ?? `Barber #${request.barber_id}`}</h3>
                          <p className="text-sm text-muted-foreground">
                            {request.start_date} s/d {request.end_date}
                          </p>
                          <p className="mt-1 text-sm text-foreground">{request.reason ?? "Tanpa alasan"}</p>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${request.status === "approved" ? "bg-primary/15 text-primary" : request.status === "rejected" ? "bg-destructive/10 text-destructive" : "bg-secondary text-muted-foreground"}`}
                          >
                            {request.status.toUpperCase()}
                          </span>
                          {request.status === "pending" ? (
                            <div className="flex gap-2">
                              <button type="button" onClick={() => void handleReviewLeave(request, "approved")} className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-secondary/50">
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleReviewLeave(request, "rejected")}
                                className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-medium text-destructive transition hover:bg-destructive/10"
                              >
                                Reject
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : null}

      {activeTab === "performance" ? (
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-foreground">Performa Barber</h2>
              <p className="mt-1 text-sm text-muted-foreground">Total booking, total revenue, rating rata-rata, jumlah pelanggan, repeat customer rate.</p>
            </div>
            <div className="sm:w-60">
              <Combobox
                value={selectedBarberId ? String(selectedBarberId) : ""}
                onChange={(value) => setSelectedBarberId(value ? Number(value) : null)}
                options={barberOptions}
                placeholder="Pilih barber"
                searchPlaceholder="Cari barber..."
                emptyMessage="Barber tidak ditemukan."
              />
            </div>
          </div>

          {selectedBarber && selectedPerformance ? (
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-xl border border-border p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Booking</p>
                <p className="mt-2 text-2xl font-semibold text-foreground">{selectedPerformance.totalBookings}</p>
              </div>
              <div className="rounded-xl border border-border p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Revenue</p>
                <p className="mt-2 text-2xl font-semibold text-primary">Rp {Math.round(selectedPerformance.totalRevenue).toLocaleString("id-ID")}</p>
              </div>
              <div className="rounded-xl border border-border p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Rating Rata-rata</p>
                <p className="mt-2 text-2xl font-semibold text-foreground">{selectedPerformance.avgRating.toFixed(2)}</p>
              </div>
              <div className="rounded-xl border border-border p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Jumlah Pelanggan</p>
                <p className="mt-2 text-2xl font-semibold text-foreground">{selectedPerformance.customerCount}</p>
              </div>
              <div className="rounded-xl border border-border p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Repeat Rate</p>
                <p className="mt-2 text-2xl font-semibold text-primary">{selectedPerformance.repeatRate.toFixed(1)}%</p>
              </div>
            </div>
          ) : (
            <div className="mt-5 rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">Pilih barber untuk melihat performa.</div>
          )}
        </div>
      ) : null}

      {activeTab === "schedule" ? (
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-foreground">Jam Kerja Barber</h2>
              <p className="mt-1 text-sm text-muted-foreground">Set jadwal harian dan override tanggal tertentu.</p>
            </div>
            <div className="sm:w-60">
              <Combobox
                value={selectedBarberId ? String(selectedBarberId) : ""}
                onChange={(value) => setSelectedBarberId(value ? Number(value) : null)}
                options={barberOptions}
                placeholder="Pilih barber"
                searchPlaceholder="Cari barber..."
                emptyMessage="Barber tidak ditemukan."
              />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
            <div className="rounded-xl border border-border p-4">
              <h3 className="font-semibold text-foreground">Jadwal Mingguan</h3>
              <div className="mt-4 space-y-3">
                {WEEK_DAYS.map((day) => {
                  const schedule = weeklySchedule.find((item) => item.day_of_week === day.day) ?? {
                    day_of_week: day.day,
                    is_off: false,
                    start_time: "09:00:00",
                    end_time: "19:00:00",
                  };

                  return (
                    <div key={day.day} className="grid grid-cols-1 gap-2 rounded-lg border border-border p-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center">
                      <p className="font-medium text-foreground">{day.label}</p>
                      <div className="inline-flex items-center gap-2 text-sm text-foreground">
                        <Checkbox id={`weekly-off-${day.day}`} checked={schedule.is_off} onCheckedChange={(checked) => handleWeeklyFieldChange(day.day, { is_off: checked === true })} />
                        <Label htmlFor={`weekly-off-${day.day}`}>Off</Label>
                      </div>
                      <input
                        type="time"
                        value={(schedule.start_time ?? "09:00:00").slice(0, 5)}
                        onChange={(event) => handleWeeklyFieldChange(day.day, { start_time: `${event.target.value}:00` })}
                        disabled={schedule.is_off}
                        className="rounded-lg border border-border px-2 py-1.5 text-sm focus:border-primary focus:outline-none disabled:opacity-50"
                      />
                      <input
                        type="time"
                        value={(schedule.end_time ?? "19:00:00").slice(0, 5)}
                        onChange={(event) => handleWeeklyFieldChange(day.day, { end_time: `${event.target.value}:00` })}
                        disabled={schedule.is_off}
                        className="rounded-lg border border-border px-2 py-1.5 text-sm focus:border-primary focus:outline-none disabled:opacity-50"
                      />
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => void handleSaveWeeklySchedule()}
                disabled={isSavingSchedule || !selectedBarberId}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <ClipboardList className="h-4 w-4" />
                {isSavingSchedule ? "Saving..." : "Simpan Jadwal Mingguan"}
              </button>
            </div>

            <div className="rounded-xl border border-border p-4">
              <h3 className="font-semibold text-foreground">Override Jadwal</h3>
              <div className="mt-4 space-y-2">
                <DatePickerField value={overrideForm.date} onChange={(value) => setOverrideForm((prev) => ({ ...prev, date: value }))} disabled={!selectedBarberId} />
                <div className="inline-flex items-center gap-2 text-sm text-foreground">
                  <Checkbox id="override-is-off" checked={overrideForm.isOff} onCheckedChange={(checked) => setOverrideForm((prev) => ({ ...prev, isOff: checked === true }))} />
                  <Label htmlFor="override-is-off">Hari Libur</Label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="time"
                    value={overrideForm.startTime}
                    onChange={(event) => setOverrideForm((prev) => ({ ...prev, startTime: event.target.value }))}
                    disabled={overrideForm.isOff}
                    className="rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none disabled:opacity-50"
                  />
                  <input
                    type="time"
                    value={overrideForm.endTime}
                    onChange={(event) => setOverrideForm((prev) => ({ ...prev, endTime: event.target.value }))}
                    disabled={overrideForm.isOff}
                    className="rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none disabled:opacity-50"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Catatan"
                  value={overrideForm.note}
                  onChange={(event) => setOverrideForm((prev) => ({ ...prev, note: event.target.value }))}
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
                <Button type="button" onClick={() => void handleAddOverride()} disabled={!selectedBarberId} variant="outline" className="w-full">
                  <Plus className="h-4 w-4" />
                  Tambah Override
                </Button>
              </div>

              <div className="mt-4 space-y-2">
                {scheduleOverrides.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Belum ada override jadwal.</p>
                ) : (
                  scheduleOverrides.map((override) => (
                    <div key={override.id} className="rounded-lg border border-border p-3 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-foreground">{override.date}</p>
                          <p className="text-xs text-muted-foreground">{override.is_off ? "OFF" : `${override.start_time?.slice(0, 5) ?? "09:00"} - ${override.end_time?.slice(0, 5) ?? "19:00"}`}</p>
                          {override.note ? <p className="mt-1 text-xs text-muted-foreground">{override.note}</p> : null}
                        </div>
                        <button type="button" onClick={() => void handleDeleteOverride(override.id)} className="rounded-md border border-destructive/30 px-2 py-1 text-xs font-medium text-destructive transition hover:bg-destructive/10">
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {activeTab === "reviews" ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1.5fr]">
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-foreground">Input Feedback Barber</h2>
            <form className="mt-5 space-y-4" onSubmit={(event) => void handleCreateReview(event)}>
              <div className="space-y-1.5">
                <Label>Barber</Label>
                <Combobox
                  value={reviewForm.barberId}
                  onChange={(value) => setReviewForm((prev) => ({ ...prev, barberId: value }))}
                  options={barberOptions}
                  placeholder="Pilih barber"
                  searchPlaceholder="Cari barber..."
                  emptyMessage="Barber tidak ditemukan."
                />
              </div>
              <input
                type="text"
                placeholder="Nama pelanggan (opsional)"
                value={reviewForm.customerName}
                onChange={(event) => setReviewForm((prev) => ({ ...prev, customerName: event.target.value }))}
                className="w-full rounded-lg border border-border px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
              />
              <div className="space-y-1.5">
                <Label>Rating</Label>
                <Combobox
                  value={reviewForm.rating}
                  onChange={(value) => setReviewForm((prev) => ({ ...prev, rating: value }))}
                  options={RATING_OPTIONS}
                  placeholder="Pilih rating"
                  searchPlaceholder="Cari rating..."
                  emptyMessage="Rating tidak ditemukan."
                />
              </div>
              <textarea
                rows={4}
                placeholder="Komentar"
                value={reviewForm.comment}
                onChange={(event) => setReviewForm((prev) => ({ ...prev, comment: event.target.value }))}
                className="w-full rounded-lg border border-border px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
                required
              />
              <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90">
                <Plus className="h-4 w-4" />
                Simpan Feedback
              </button>
            </form>
          </div>

          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-xl font-semibold text-foreground">Review & Feedback</h2>
              <div className="flex items-center gap-2">
                <div className="w-40">
                  <Combobox
                    value={reviewFilter.barberId}
                    onChange={(value) => setReviewFilter((prev) => ({ ...prev, barberId: value }))}
                    options={[{ value: "all", label: "Semua barber" }, ...barberOptions]}
                    placeholder="Filter barber"
                    searchPlaceholder="Cari barber..."
                    emptyMessage="Barber tidak ditemukan."
                  />
                </div>
                <div className="w-36">
                  <Combobox
                    value={reviewFilter.rating}
                    onChange={(value) => setReviewFilter((prev) => ({ ...prev, rating: value }))}
                    options={REVIEW_FILTER_RATING_OPTIONS}
                    placeholder="Semua rating"
                    searchPlaceholder="Cari rating..."
                    emptyMessage="Rating tidak ditemukan."
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {filteredReviews.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">Tidak ada review untuk filter saat ini.</div>
              ) : (
                filteredReviews.map((review) => {
                  const barber = barbers.find((item) => item.id === review.barber_id);
                  return (
                    <div key={review.id} className="rounded-xl border border-border p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-foreground">{barber?.display_name ?? `Barber #${review.barber_id}`}</p>
                          <p className="text-xs text-muted-foreground">
                            {review.customer_name ?? "Anonymous"} • {new Date(review.created_at).toLocaleDateString("id-ID")}
                          </p>
                        </div>
                        <span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs font-medium text-primary">Rating {Number(review.rating).toFixed(1)}</span>
                      </div>
                      <p className="mt-2 text-sm text-foreground">{review.comment}</p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : null}

      {activeTab === "compensation" ? (
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-foreground">Komisi / Gaji Barber</h2>
              <p className="mt-1 text-sm text-muted-foreground">Set komisi per layanan (%/fixed), tracking earning, dan export laporan.</p>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-48">
                <Combobox
                  value={selectedBarberId ? String(selectedBarberId) : ""}
                  onChange={(value) => setSelectedBarberId(value ? Number(value) : null)}
                  options={barberOptions}
                  placeholder="Pilih barber"
                  searchPlaceholder="Cari barber..."
                  emptyMessage="Barber tidak ditemukan."
                />
              </div>
              <div className="w-36">
                <Combobox
                  value={exportPeriod}
                  onChange={(value) => setExportPeriod(value as "weekly" | "monthly")}
                  options={EXPORT_PERIOD_OPTIONS}
                  placeholder="Pilih periode"
                  searchPlaceholder="Cari periode..."
                  emptyMessage="Periode tidak ditemukan."
                />
              </div>
              <Button type="button" onClick={exportCompensationReport} disabled={!selectedBarber} variant="outline">
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            </div>
          </div>

          {selectedBarber ? (
            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-border p-4">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Revenue</p>
                  <p className="mt-2 text-2xl font-semibold text-foreground">Rp {Math.round(compensationSummary.totalRevenue).toLocaleString("id-ID")}</p>
                </div>
                <div className="rounded-xl border border-border p-4">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Komisi</p>
                  <p className="mt-2 text-2xl font-semibold text-primary">Rp {Math.round(compensationSummary.totalCommission).toLocaleString("id-ID")}</p>
                </div>
                <div className="rounded-xl border border-border p-4">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Net Revenue</p>
                  <p className="mt-2 text-2xl font-semibold text-foreground">Rp {Math.round(compensationSummary.totalRevenue - compensationSummary.totalCommission).toLocaleString("id-ID")}</p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="min-w-full">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-3 py-3">Service</th>
                      <th className="px-3 py-3">Mode</th>
                      <th className="px-3 py-3">Value</th>
                      <th className="px-3 py-3 text-right">Total Komisi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compensationRows.map((row) => (
                      <tr key={row.serviceId} className="border-b border-border/60 text-sm text-foreground">
                        <td className="px-3 py-3 font-medium">{row.serviceName}</td>
                        <td className="px-3 py-3">
                          <div className="w-36">
                            <Combobox
                              value={row.mode}
                              onChange={(value) => handleCommissionChange(row.serviceId, { mode: value as CommissionMode })}
                              options={COMMISSION_MODE_OPTIONS}
                              placeholder="Pilih mode"
                              searchPlaceholder="Cari mode..."
                              emptyMessage="Mode tidak ditemukan."
                              className="h-9 py-2 text-xs"
                            />
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <input
                            type="number"
                            min={0}
                            value={row.value}
                            onChange={(event) => handleCommissionChange(row.serviceId, { value: Number(event.target.value) })}
                            className="w-28 rounded-lg border border-border px-2 py-1.5 text-xs focus:border-primary focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-3 text-right font-semibold text-primary">Rp {Math.round(row.totalCommission).toLocaleString("id-ID")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                onClick={() => void handleSaveCommissions()}
                disabled={isSavingCommission}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <DollarSign className="h-4 w-4" />
                {isSavingCommission ? "Saving..." : "Simpan Rule Komisi"}
              </button>
            </div>
          ) : (
            <div className="mt-5 rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">Pilih barber untuk mengatur komisi.</div>
          )}
        </div>
      ) : null}

      <div className="rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <Scissors className="h-4 w-4" />
          <span>Data cuti, jadwal, review, dan komisi sekarang dipersist ke backend Laravel sehingga sinkron antar perangkat/admin.</span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <Users className="h-4 w-4" />
          <span>Saat request cuti disetujui, filter barber booking otomatis menghormati periode cuti berdasarkan tanggal booking.</span>
        </div>
      </div>
    </div>
  );
}
