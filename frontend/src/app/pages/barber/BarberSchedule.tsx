"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "../../components/ui/Card";
import { Calendar, Clock, User, AlertCircle } from "lucide-react";
import { api, Booking, getAuthSession, onSessionChange, User as AuthUser } from "@/src/lib/api";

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

    const isoDate = date.toISOString().slice(0, 10);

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
        <h1 className="text-3xl font-bold mb-2">My Schedule</h1>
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
        <h2 className="text-lg sm:text-xl font-semibold mb-6">Current Week Schedule</h2>

        <div className="overflow-x-auto pb-1">
          <div className="flex gap-3 sm:grid sm:grid-cols-7 sm:gap-3 min-w-max sm:min-w-0">
            {weekSchedule.map((day) => {
              const isToday = day.isoDate === new Date().toISOString().slice(0, 10);

              return (
                <div key={day.isoDate} className={`rounded-xl border ${isToday ? "border-primary bg-primary/5" : "border-border bg-secondary/30"} w-[220px] sm:w-auto`}>
                  <div className="p-3 border-b border-border">
                    <p className="font-semibold text-sm">{day.day}</p>
                    <p className="text-xs text-muted-foreground">{day.dateLabel}</p>
                  </div>

                  <div className="p-2 space-y-2">
                    {day.appointments.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-4">No Appointment</p>
                    ) : (
                      day.appointments.map((booking) => (
                        <div key={booking.id} className="p-2 rounded-lg bg-background border border-border">
                          <p className="text-xs font-medium mb-0.5">{toTimeLabel(booking.schedule_at)}</p>
                          <p className="text-xs text-muted-foreground truncate">{booking.customer?.name ?? "Customer"}</p>
                          <p className="text-xs text-primary">{booking.service?.name ?? "Service"}</p>
                        </div>
                      ))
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
