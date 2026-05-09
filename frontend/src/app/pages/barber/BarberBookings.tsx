"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Clock, Scissors, Check, Play, X, AlertCircle } from "lucide-react";
import { api, Booking, getAuthSession, onSessionChange, User as AuthUser } from "@/src/lib/api";
import { formatRupiah } from "@/src/lib/currency";
import { getWibTodayInput } from "@/src/app/lib/wib-date";

function toTimeLabel(value: string): string {
  return new Date(value).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toDuration(startAt: string, endAt: string): string {
  const start = new Date(startAt).getTime();
  const end = new Date(endAt).getTime();
  const minutes = Math.max(0, Math.round((end - start) / 60000));
  return `${minutes} min`;
}

function isUpcomingStatus(status: string): boolean {
  return status === "pending" || status === "confirmed";
}

function statusClass(status: string): string {
  if (status === "completed") {
    return "bg-green-500/20 text-green-500";
  }

  if (status === "in_progress") {
    return "bg-primary/20 text-primary";
  }

  if (status === "cancelled") {
    return "bg-destructive/20 text-destructive";
  }

  return "bg-secondary text-muted-foreground";
}

export function BarberBookings() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState<number | null>(null);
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

    const loadBookings = async (): Promise<void> => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const today = getWibTodayInput();
        const response = await api.booking.list({ date: today, per_page: 100 });

        if (!active) {
          return;
        }

        setBookings(response.data);
      } catch (error) {
        if (!active) {
          return;
        }

        setErrorMessage(error instanceof Error ? error.message : "Failed to load bookings.");
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void loadBookings();

    return () => {
      active = false;
    };
  }, []);

  const completed = useMemo(() => bookings.filter((booking) => booking.status === "completed").length, [bookings]);
  const inProgress = useMemo(() => bookings.filter((booking) => booking.status === "in_progress").length, [bookings]);
  const upcoming = useMemo(() => bookings.filter((booking) => isUpcomingStatus(booking.status)).length, [bookings]);
  const orderedBookings = useMemo(() => {
    return [...bookings].sort((a, b) => {
      const aPendingRank = a.status === "pending" ? 1 : 0;
      const bPendingRank = b.status === "pending" ? 1 : 0;

      if (aPendingRank !== bPendingRank) {
        return aPendingRank - bPendingRank;
      }

      const aTime = new Date(a.schedule_at).getTime();
      const bTime = new Date(b.schedule_at).getTime();

      if (aTime !== bTime) {
        return aTime - bTime;
      }

      return a.id - b.id;
    });
  }, [bookings]);

  const updateStatus = async (id: number, status: string): Promise<void> => {
    setErrorMessage(null);
    setIsSaving(id);

    try {
      const response = await api.booking.update(id, { status });
      setBookings((previous) => previous.map((booking) => (booking.id === id ? response.data : booking)));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to update booking status.");
    } finally {
      setIsSaving(null);
    }
  };

  if (!currentUser) {
    return (
      <Card>
        <h1 className="text-2xl font-bold mb-2">Today's Jobs</h1>
        <p className="text-muted-foreground">Please sign in as barber to view bookings.</p>
      </Card>
    );
  }

  if (currentUser.role !== "barber") {
    return (
      <Card>
        <h1 className="text-2xl font-bold mb-2">Today's Jobs</h1>
        <p className="text-muted-foreground">This page is only available for barber accounts.</p>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card>
        <p className="text-muted-foreground">Loading bookings...</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="mb-2 text-2xl font-bold sm:text-3xl">Today's Jobs</h1>
        <p className="text-muted-foreground">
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

      <Card className="sm:hidden">
        <div className="grid grid-cols-3 gap-2">
          <div>
            <p className="mb-1 text-[11px] leading-none text-muted-foreground">Completed</p>
            <p className="text-2xl font-bold leading-none text-green-500">{completed}</p>
          </div>
          <div>
            <p className="mb-1 text-[11px] leading-none text-muted-foreground">In Progress</p>
            <p className="text-2xl font-bold leading-none text-primary">{inProgress}</p>
          </div>
          <div>
            <p className="mb-1 text-[11px] leading-none text-muted-foreground">Upcoming</p>
            <p className="text-2xl font-bold leading-none">{upcoming}</p>
          </div>
        </div>
      </Card>

      <div className="hidden sm:grid sm:grid-cols-3 gap-4">
        <Card>
          <p className="text-sm text-muted-foreground mb-1">Completed</p>
          <p className="text-3xl font-bold text-green-500">{completed}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted-foreground mb-1">In Progress</p>
          <p className="text-3xl font-bold text-primary">{inProgress}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted-foreground mb-1">Upcoming</p>
          <p className="text-3xl font-bold">{upcoming}</p>
        </Card>
      </div>

      <div className="space-y-3 sm:space-y-4">
        {orderedBookings.length > 0 ? (
          orderedBookings.map((booking) => (
            <Card key={booking.id} className={`${booking.status === "in_progress" ? "border-primary ring-2 ring-primary/20" : booking.status === "completed" ? "opacity-60" : ""}`}>
              <div className="mb-3 flex flex-col gap-3 sm:mb-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="flex gap-3 sm:gap-4">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 sm:size-16">
                    <Scissors className="size-6 text-primary sm:size-8" />
                  </div>
                  <div>
                    <h3 className="mb-1 text-sm font-semibold sm:text-base sm:font-semibold">{booking.customer?.name ?? "Customer"}</h3>
                    <p className="mb-2 text-xs text-muted-foreground sm:text-sm">{booking.customer?.phone ?? "Phone unavailable"}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs sm:gap-4 sm:text-sm">
                      <span className="flex items-center gap-1">
                        <Clock className="size-3.5 text-muted-foreground sm:size-4" />
                        {toTimeLabel(booking.schedule_at)}
                      </span>
                      <span className="text-muted-foreground">• {toDuration(booking.schedule_at, booking.end_at)}</span>
                    </div>
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <p className="mb-2 text-base font-bold text-primary sm:text-xl">{formatRupiah(booking.price)}</p>
                  <span className={`inline-block rounded-lg px-2.5 py-1 text-xs font-medium sm:px-3 sm:text-sm ${statusClass(booking.status)}`}>{booking.status.replace("_", " ")}</span>
                </div>
              </div>

              <div className="border-t border-border pt-3 sm:pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-medium sm:text-base">{booking.service?.name ?? "Service"}</p>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  {isUpcomingStatus(booking.status) && (
                    <>
                      <Button onClick={() => void updateStatus(booking.id, "in_progress")} className="w-full gap-2 sm:flex-1" disabled={isSaving === booking.id || booking.status === "pending"}>
                        <Play className="size-4" />
                        {booking.status === "pending" ? "Waiting Confirmation" : isSaving === booking.id ? "Updating..." : "Start Service"}
                      </Button>
                      <Button variant="outline" onClick={() => void updateStatus(booking.id, "cancelled")} className="w-full gap-2 sm:w-auto" disabled={isSaving === booking.id}>
                        <X className="size-4" />
                        Cancel
                      </Button>
                    </>
                  )}

                  {booking.status === "in_progress" && (
                    <>
                      <Button onClick={() => void updateStatus(booking.id, "completed")} className="w-full gap-2 sm:flex-1" disabled={isSaving === booking.id}>
                        <Check className="size-4" />
                        {isSaving === booking.id ? "Updating..." : "Mark Complete"}
                      </Button>
                      <Button variant="outline" onClick={() => void updateStatus(booking.id, "cancelled")} className="w-full gap-2 sm:w-auto" disabled={isSaving === booking.id}>
                        <X className="size-4" />
                        Cancel
                      </Button>
                    </>
                  )}

                  {booking.status === "completed" && (
                    <div className="flex items-center gap-2 px-3 py-2 text-green-500 sm:px-4">
                      <Check className="size-5" />
                      <span className="font-medium">Service Completed</span>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))
        ) : (
          <Card>
            <p className="text-sm text-muted-foreground">No bookings for today.</p>
          </Card>
        )}
      </div>
    </div>
  );
}
