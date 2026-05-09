"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "../../components/ui/Card";
import { Calendar, Clock, User, AlertCircle } from "lucide-react";
import { api, Booking, getAuthSession, onSessionChange, User as AuthUser } from "@/src/lib/api";
import { formatDateInputWib, getWibTodayInput } from "@/src/app/lib/wib-date";

interface WeekDaySchedule {
  day: string;
  dateLabel: string;
  isoDate: string;
  appointments: Booking[];
}

function startOfWeek(date: Date): Date {
  const copy = new Date(date);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function buildWeekDays(schedule: Booking[]): WeekDaySchedule[] {
  const weekStart = startOfWeek(new Date());

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);

    const isoDate = formatDateInputWib(date);

    return {
      day: date.toLocaleDateString("en-US", { weekday: "short" }),
      dateLabel: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      isoDate,
      appointments: schedule.filter((booking) => booking.schedule_at.slice(0, 10) === isoDate),
    };
  });
}

function toTimeLabel(value: string): string {
  return new Date(value).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function appointmentCardClass(status: Booking["status"]): string {
  if (status === "pending") {
    return "border-border bg-muted/40 text-muted-foreground opacity-80";
  }

  if (status === "confirmed") {
    return "border-primary/25 bg-primary/5 text-foreground";
  }

  if (status === "in_progress") {
    return "border-primary/40 bg-primary/10 text-foreground";
  }

  if (status === "completed") {
    return "border-green-500/30 bg-green-500/10 text-foreground";
  }

  if (status === "cancelled") {
    return "border-destructive/25 bg-destructive/10 text-muted-foreground";
  }

  return "border-border bg-background text-foreground";
}

function appointmentServiceClass(status: Booking["status"]): string {
  if (status === "completed") {
    return "text-green-600";
  }

  if (status === "cancelled") {
    return "text-destructive";
  }

  if (status === "confirmed" || status === "in_progress") {
    return "text-primary";
  }

  return "text-muted-foreground";
}

export function BarberSchedule() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [barberName, setBarberName] = useState("Barber");
  const [todayCount, setTodayCount] = useState(0);
  const [weekCount, setWeekCount] = useState(0);
  const [minutesScheduled, setMinutesScheduled] = useState(0);
  const [thisWeekSchedule, setThisWeekSchedule] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const sync = (): void => {
      const session = getAuthSession();
      setCurrentUser(session?.user ?? null);
    };

    sync();
    return onSessionChange(sync);
  }, []);

  useEffect(() => {
    let active = true;

    const session = getAuthSession();
    if (!session || session.user.role !== "barber") {
      setIsLoading(false);
      return;
    }

    const loadData = async (): Promise<void> => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const response = await api.dashboard.barber();

        if (!active) {
          return;
        }

        setBarberName(response.data.barber?.display_name ?? session.user.name);
        setTodayCount(response.data.metrics.today);
        setWeekCount(response.data.metrics.this_week);
        setMinutesScheduled(response.data.metrics.minutes_scheduled);
        setThisWeekSchedule(response.data.this_week_schedule);
      } catch (error) {
        if (!active) {
          return;
        }

        setErrorMessage(error instanceof Error ? error.message : "Failed to load barber schedule.");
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

  const weekSchedule = useMemo(() => buildWeekDays(thisWeekSchedule), [thisWeekSchedule]);

  if (!currentUser) {
    return (
      <Card>
        <h1 className="text-2xl font-bold mb-2">My Schedule</h1>
        <p className="text-muted-foreground">Please sign in as barber to view schedule.</p>
      </Card>
    );
  }

  if (currentUser.role !== "barber") {
    return (
      <Card>
        <h1 className="text-2xl font-bold mb-2">My Schedule</h1>
        <p className="text-muted-foreground">This page is available only for barber accounts.</p>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card>
        <p className="text-muted-foreground">Loading schedule...</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="mb-2 text-2xl font-bold sm:text-3xl">My Schedule</h1>
        <p className="text-muted-foreground">{barberName}</p>
      </div>

      {errorMessage && (
        <Card className="border-destructive/40 bg-destructive/10 text-destructive">
          <div className="flex items-start gap-2 text-sm">
            <AlertCircle className="size-4 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        </Card>
      )}

      <Card className="sm:hidden">
        <div className="grid grid-cols-3 gap-2">
          <div>
            <p className="mb-1 text-[11px] leading-none text-muted-foreground">This Week</p>
            <p className="text-2xl font-bold leading-none">{weekCount}</p>
          </div>
          <div>
            <p className="mb-1 text-[11px] leading-none text-muted-foreground">Total Minutes</p>
            <p className="text-2xl font-bold leading-none text-primary">{minutesScheduled}</p>
          </div>
          <div>
            <p className="mb-1 text-[11px] leading-none text-muted-foreground">Today</p>
            <p className="text-2xl font-bold leading-none">{todayCount}</p>
          </div>
        </div>
      </Card>

      <div className="hidden sm:grid sm:grid-cols-3 gap-4">
        <Card>
          <div className="flex items-center gap-3">
            <div className="size-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Calendar className="size-6 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{weekCount}</p>
              <p className="text-sm text-muted-foreground">This Week</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <div className="size-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Clock className="size-6 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{minutesScheduled}</p>
              <p className="text-sm text-muted-foreground">Total Minutes</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <div className="size-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <User className="size-6 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{todayCount}</p>
              <p className="text-sm text-muted-foreground">Today</p>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold sm:text-xl">Current Week Schedule</h2>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">Warna kartu mengikuti status booking.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground sm:text-xs">
            <span className="flex items-center gap-1.5 rounded-full border border-border bg-background px-2 py-1">
              <span className="size-2 rounded-full bg-muted-foreground/70" />
              Pending
            </span>
            <span className="flex items-center gap-1.5 rounded-full border border-border bg-background px-2 py-1">
              <span className="size-2 rounded-full bg-primary/70" />
              Confirmed / In Progress
            </span>
            <span className="flex items-center gap-1.5 rounded-full border border-border bg-background px-2 py-1">
              <span className="size-2 rounded-full bg-green-500/70" />
              Completed
            </span>
            <span className="flex items-center gap-1.5 rounded-full border border-border bg-background px-2 py-1">
              <span className="size-2 rounded-full bg-destructive/70" />
              Cancelled
            </span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="flex min-w-max gap-2 sm:grid sm:min-w-0 sm:grid-cols-7 sm:gap-3">
            {weekSchedule.map((day) => {
              const isToday = day.isoDate === getWibTodayInput();

              return (
                <div key={day.isoDate} className={`w-[180px] rounded-xl border sm:w-auto ${isToday ? "border-primary bg-primary/5" : "border-border bg-secondary/30"}`}>
                  <div className="flex items-center justify-between gap-2 border-b border-border px-2.5 py-2 sm:p-3">
                    <p className="text-xs font-semibold leading-none sm:text-sm">{day.day}</p>
                    <p className="text-[11px] leading-none text-muted-foreground sm:text-xs">{day.dateLabel}</p>
                  </div>

                  <div className="space-y-1.5 p-2">
                    {day.appointments.length === 0 ? (
                      <p className="py-4 text-center text-[11px] text-muted-foreground sm:text-xs">No Appointment</p>
                    ) : (
                      day.appointments.map((booking) => {
                        return (
                          <div key={booking.id} className={`rounded-lg border p-2 ${appointmentCardClass(booking.status)}`}>
                            <p className="mb-0.5 text-[11px] font-medium leading-none sm:text-xs">{toTimeLabel(booking.schedule_at)}</p>
                            <p className="truncate text-[11px] leading-tight sm:text-xs">{booking.customer?.name ?? "Customer"}</p>
                            <p className={`text-[11px] leading-tight sm:text-xs ${appointmentServiceClass(booking.status)}`}>{booking.service?.name ?? "Service"}</p>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>
    </div>
  );
}
