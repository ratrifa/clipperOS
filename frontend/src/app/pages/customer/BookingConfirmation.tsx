"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { CheckCircle, Calendar, Clock, User, Scissors, Gift, Mail, Phone, BadgeCheck } from "lucide-react";
import { Booking, getAuthSession } from "@/src/lib/api";
import { formatRupiah } from "@/src/lib/currency";

export function BookingConfirmation() {
  const [booking, setBooking] = useState<Booking | null>(null);

  useEffect(() => {
    const data = sessionStorage.getItem("clipperos.last-booking");
    if (!data) {
      return;
    }

    try {
      setBooking(JSON.parse(data) as Booking);
    } catch {
      setBooking(null);
    }
  }, []);

  const scheduleDate = useMemo(() => {
    if (!booking?.schedule_at) {
      return null;
    }

    const date = new Date(booking.schedule_at);

    return {
      dateText: date.toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
      timeText: date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
  }, [booking]);

  const authSession = getAuthSession();
  const isCustomerLoggedIn = authSession?.user.role === "customer";
  const customerDetails = booking?.customer ?? authSession?.user.customer ?? null;

  if (!booking) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="text-center max-w-md">
          <p className="text-muted-foreground">No recent booking confirmation found.</p>
          <Button asChild className="mt-4">
            <Link href="/book">Make a Booking</Link>
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-12">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center size-20 rounded-full bg-primary/20 mb-4">
            <CheckCircle className="size-12 text-primary" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold mb-2">Booking Confirmed!</h1>
          <p className="text-muted-foreground">Your appointment has been successfully booked.</p>
          <p className="text-sm text-muted-foreground mt-1">
            Booking ID: <span className="font-mono text-foreground">{booking.booking_number}</span>
          </p>
        </div>

        <Card className="mb-6">
          <h2 className="font-semibold text-lg mb-4">Appointment Details</h2>
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Scissors className="size-5 text-primary" />
              </div>
              <div>
                <p className="font-medium">{booking.service?.name ?? "Service"}</p>
                <p className="text-sm text-muted-foreground">
                  {formatRupiah(booking.price)}
                  {booking.service ? ` • ${booking.service.duration_minutes} min` : ""}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <User className="size-5 text-primary" />
              </div>
              <div>
                <p className="font-medium">{booking.barber?.display_name ?? "Assigned Barber"}</p>
                <p className="text-sm text-muted-foreground">{booking.barber ? `⭐ ${booking.barber.rating.toFixed(1)} rating` : "Barber details unavailable"}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Calendar className="size-5 text-primary" />
              </div>
              <div>
                <p className="font-medium">{scheduleDate?.dateText ?? "Scheduled Date"}</p>
                <p className="text-sm text-muted-foreground flex items-center gap-1">
                  <Clock className="size-3.5" />
                  {scheduleDate?.timeText ?? "-"}
                </p>
              </div>
            </div>
          </div>
        </Card>

        {customerDetails && (
          <Card className="mb-6 border-primary/20 bg-primary/5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-semibold text-lg mb-3">Your Details</h2>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-3">
                    <User className="mt-0.5 size-4 text-primary" />
                    <div>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">Name</p>
                      <p className="font-medium">{customerDetails.name}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Phone className="mt-0.5 size-4 text-primary" />
                    <div>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">Phone</p>
                      <p className="font-medium">{customerDetails.phone}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Mail className="mt-0.5 size-4 text-primary" />
                    <div>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">Email</p>
                      <p className="font-medium">{customerDetails.email ?? "-"}</p>
                    </div>
                  </div>
                </div>
              </div>

              {isCustomerLoggedIn ? (
                <Button asChild variant="outline" size="sm">
                  <Link href="/member/settings">Settings</Link>
                </Button>
              ) : null}
            </div>

            {isCustomerLoggedIn? (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-border bg-background/70 px-3 py-2 text-xs text-muted-foreground">
                <BadgeCheck className="mt-0.5 size-4 text-primary" />
                <p>
                 Data diri ada yang salah? perbaiki di{" "}
                  <Link href="/member/settings" className="font-medium text-primary hover:underline">
                   settings
                  </Link>
                  .
                </p>
            </div>
            ) : null}
          </Card>
        )}

        <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 mb-6">
          <div className="flex items-start gap-3">
            <div className="size-12 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
              <Gift className="size-6 text-primary-foreground" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold mb-1">Unlock Member Benefits</h3>
              <p className="text-sm text-muted-foreground mb-3">Track your booking history, collect loyalty points, and access exclusive promos.</p>
              {isCustomerLoggedIn ? (
                <Button asChild size="sm">
                  <Link href="/member">Open Member Dashboard</Link>
                </Button>
              ) : (
                <Button asChild size="sm">
                  <Link href="/auth?from=confirmation">Create Free Account</Link>
                </Button>
              )}
            </div>
          </div>
        </Card>

        <div className="flex flex-col sm:flex-row gap-3">
          <Button asChild variant="outline" className="w-full sm:flex-1">
            <Link href="/">Back to Home</Link>
          </Button>
          <Button asChild className="w-full sm:flex-1">
            <Link href="/book">Book Another</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
