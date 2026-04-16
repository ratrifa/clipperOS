"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Clock, Scissors, Check, Play, X, AlertCircle } from "lucide-react";
import { api, Booking, getAuthSession, onSessionChange, User as AuthUser } from "@/src/lib/api";
import { formatRupiah } from "@/src/lib/currency";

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
        const today = new Date().toISOString().slice(0, 10);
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
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Today's Jobs</h1>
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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

      <div className="space-y-4">
        {bookings.length > 0 ? (
          bookings.map((booking) => (
            <Card key={booking.id} className={`${booking.status === "in_progress" ? "border-primary ring-2 ring-primary/20" : booking.status === "completed" ? "opacity-60" : ""}`}>
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
                <div className="flex gap-3 sm:gap-4">
                  <div className="size-16 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Scissors className="size-8 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-base sm:text-lg mb-1">{booking.customer?.name ?? "Customer"}</h3>
                    <p className="text-sm text-muted-foreground mb-2">{booking.customer?.phone ?? "Phone unavailable"}</p>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-sm">
                      <span className="flex items-center gap-1.5">
                        <Clock className="size-4 text-muted-foreground" />
                        {toTimeLabel(booking.schedule_at)}
                      </span>
                      <span className="text-muted-foreground">• {toDuration(booking.schedule_at, booking.end_at)}</span>
                    </div>
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <p className="font-bold text-lg sm:text-xl text-primary mb-2">{formatRupiah(booking.price)}</p>
                  <span className={`inline-block px-3 py-1 rounded-lg text-sm font-medium ${statusClass(booking.status)}`}>{booking.status.replace("_", " ")}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-border">
                <div className="flex items-center justify-between mb-3">
                  <p className="font-medium">{booking.service?.name ?? "Service"}</p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  {isUpcomingStatus(booking.status) && (
                    <Button onClick={() => void updateStatus(booking.id, "in_progress")} className="flex-1 gap-2" disabled={isSaving === booking.id}>
                      <Play className="size-4" />
                      {isSaving === booking.id ? "Updating..." : "Start Service"}
                    </Button>
                  )}

                  {booking.status === "in_progress" && (
                    <>
                      <Button onClick={() => void updateStatus(booking.id, "completed")} className="flex-1 gap-2" disabled={isSaving === booking.id}>
                        <Check className="size-4" />
                        {isSaving === booking.id ? "Updating..." : "Mark Complete"}
                      </Button>
                      <Button variant="outline" onClick={() => void updateStatus(booking.id, "cancelled")} className="gap-2" disabled={isSaving === booking.id}>
                        <X className="size-4" />
                        Cancel
                      </Button>
                    </>
                  )}

                  {booking.status === "completed" && (
                    <div className="flex items-center gap-2 text-green-500 px-4 py-2">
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
