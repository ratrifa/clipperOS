"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Card } from "../../components/ui/Card";
import { Calendar as CalendarIcon, Clock, User, Scissors, Check, AlertCircle } from "lucide-react";
import { Calendar } from "../../components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/popover";
import { api, ApiError, BookingAvailability, getAuthSession, onSessionChange, Barber, Service, User as AuthUser } from "@/src/lib/api";
import { formatRupiah } from "@/src/lib/currency";
import { formatDateInputWib, formatDateLabelWib, getWibTodayStart, parseDateInputWib } from "@/src/app/lib/wib-date";

const timeSlots = ["09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM", "12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM", "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM"];

function readApiError(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return "Something went wrong. Please try again.";
  }

  const firstFieldError = Object.values(error.errors)[0]?.[0];
  return firstFieldError ?? error.message;
}

function combineDateAndTime(date: string, time: string): string {
  const [clock, period] = time.split(" ");
  const [hourText, minuteText] = clock.split(":");
  let hour = Number(hourText);
  const minute = Number(minuteText);

  if (period === "PM" && hour < 12) {
    hour += 12;
  }

  if (period === "AM" && hour === 12) {
    hour = 0;
  }

  const hour24 = String(hour).padStart(2, "0");
  const minute24 = String(minute).padStart(2, "0");

  return new Date(`${date}T${hour24}:${minute24}:00+07:00`).toISOString();
}

function slotDateTime(date: string, time: string): Date {
  const [clock, period] = time.split(" ");
  const [hourText, minuteText] = clock.split(":");
  let hour = Number(hourText);
  const minute = Number(minuteText);

  if (period === "PM" && hour < 12) {
    hour += 12;
  }

  if (period === "AM" && hour === 12) {
    hour = 0;
  }

  const localDate = parseDateInputWib(date) ?? new Date(`${date}T00:00:00+07:00`);
  localDate.setHours(hour, minute, 0, 0);

  return localDate;
}

function formatDisplayDate(value: string): string {
  if (!value) {
    return "Pick a date";
  }

  return formatDateLabelWib(value, "en-US");
}

function formatDateInputValue(date: Date): string {
  return formatDateInputWib(date);
}

export function BookingPage() {
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [services, setServices] = useState<Service[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [isLoadingBarbers, setIsLoadingBarbers] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [occupiedSchedules, setOccupiedSchedules] = useState<BookingAvailability[]>([]);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [selectedServiceCategory, setSelectedServiceCategory] = useState<string>("Haircut");

  const [formData, setFormData] = useState({
    service: "",
    barber: "",
    date: "",
    time: "",
    name: "",
    phone: "",
    email: "",
  });

  useEffect(() => {
    let active = true;

    const loadOptions = async (): Promise<void> => {
      setIsLoadingOptions(true);
      setErrorMessage(null);

      try {
        const serviceResponse = await api.public.listServices({ per_page: 50 });

        if (!active) {
          return;
        }

        setServices(serviceResponse.data);
      } catch (error) {
        if (!active) {
          return;
        }

        setErrorMessage(readApiError(error));
      } finally {
        if (active) {
          setIsLoadingOptions(false);
        }
      }
    };

    void loadOptions();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    const loadBarbersByDate = async (): Promise<void> => {
      setIsLoadingBarbers(true);

      try {
        const response = await api.public.listBarbers({
          per_page: 50,
          date: formData.date || undefined,
        });

        if (!active) {
          return;
        }

        setBarbers(response.data);
        setFormData((prev) => {
          if (!prev.barber) {
            return prev;
          }

          const stillAvailable = response.data.some((barber) => String(barber.id) === prev.barber);
          if (stillAvailable) {
            return prev;
          }

          return {
            ...prev,
            barber: "",
            time: "",
          };
        });
      } catch {
        if (!active) {
          return;
        }

        setBarbers([]);
      } finally {
        if (active) {
          setIsLoadingBarbers(false);
        }
      }
    };

    void loadBarbersByDate();

    return () => {
      active = false;
    };
  }, [formData.date]);

  useEffect(() => {
    let active = true;

    const loadAvailability = async (): Promise<void> => {
      if (!formData.date || !formData.barber) {
        setOccupiedSchedules([]);
        return;
      }

      setIsLoadingAvailability(true);

      try {
        const response = await api.public.listBookingAvailability({
          date: formData.date,
          barber_id: Number(formData.barber),
        });

        if (!active) {
          return;
        }

        setOccupiedSchedules(response.data);
      } catch {
        if (!active) {
          return;
        }

        setOccupiedSchedules([]);
      } finally {
        if (active) {
          setIsLoadingAvailability(false);
        }
      }
    };

    void loadAvailability();

    return () => {
      active = false;
    };
  }, [formData.date, formData.barber]);

  useEffect(() => {
    const syncSession = (): void => {
      const session = getAuthSession();
      setCurrentUser(session?.user ?? null);
    };

    syncSession();
    return onSessionChange(syncSession);
  }, []);

  const selectedService = useMemo(() => services.find((service) => String(service.id) === formData.service), [services, formData.service]);

  const serviceCategories = useMemo(() => {
    const categories = [...new Set(services.map((service) => service.category).filter(Boolean))];

    return categories.sort((a, b) => {
      if (a.toLowerCase() === "haircut") {
        return -1;
      }

      if (b.toLowerCase() === "haircut") {
        return 1;
      }

      return a.localeCompare(b);
    });
  }, [services]);

  const filteredServices = useMemo(() => {
    return services.filter((service) => service.category === selectedServiceCategory);
  }, [services, selectedServiceCategory]);

  useEffect(() => {
    if (serviceCategories.length === 0) {
      return;
    }

    if (serviceCategories.includes(selectedServiceCategory)) {
      return;
    }

    setSelectedServiceCategory(serviceCategories[0]);
  }, [selectedServiceCategory, serviceCategories]);

  const selectedBarber = useMemo(() => barbers.find((barber) => String(barber.id) === formData.barber), [barbers, formData.barber]);
  const memberCustomer = currentUser?.role === "customer" ? currentUser.customer : null;
  const memberEmail = currentUser?.email ?? memberCustomer?.email ?? "";
  const isMemberBooking = Boolean(memberCustomer);

  const unavailableSlots = useMemo(() => {
    if (!formData.date || occupiedSchedules.length === 0) {
      return new Set<string>();
    }

    const taken = new Set<string>();

    for (const slot of timeSlots) {
      const slotAt = slotDateTime(formData.date, slot);
      const isTaken = occupiedSchedules.some((booking) => {
        const startAt = new Date(booking.schedule_at);
        const endAt = new Date(booking.end_at);
        return slotAt >= startAt && slotAt < endAt;
      });

      if (isTaken) {
        taken.add(slot);
      }
    }

    return taken;
  }, [formData.date, occupiedSchedules]);

  useEffect(() => {
    if (!formData.time || !unavailableSlots.has(formData.time)) {
      return;
    }

    setFormData((prev) => ({ ...prev, time: "" }));
  }, [formData.time, unavailableSlots]);

  const handleSubmit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();

    if (isSubmitting || !selectedService || !selectedBarber) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const session = getAuthSession();
      const sessionCustomer = session?.user.role === "customer" ? session.user.customer : null;
      const scheduleAt = combineDateAndTime(formData.date, formData.time);
      const payload = {
        service_id: selectedService.id,
        barber_id: selectedBarber.id,
        schedule_at: scheduleAt,
        notes: undefined,
        source: session ? ("web" as const) : ("guest" as const),
        customer_name: sessionCustomer?.name ?? (formData.name || undefined),
        customer_phone: sessionCustomer?.phone ?? (formData.phone || undefined),
        customer_email: sessionCustomer?.email ?? (formData.email || undefined),
      };

      const response = await api.public.createBooking(payload);

      sessionStorage.setItem("clipperos.last-booking", JSON.stringify(response.data));
      router.push("/booking/confirmation");
    } catch (error) {
      setErrorMessage(readApiError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoadingOptions) {
    return (
      <div className="min-h-screen py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <Card>
            <p className="text-muted-foreground">Loading booking options...</p>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold mb-2">Book Your Appointment</h1>
          <p className="text-muted-foreground">No login required and it takes less than 60 seconds</p>
        </div>

        {errorMessage && (
          <Card className="mb-6 border-destructive/40 bg-destructive/10 text-destructive">
            <div className="flex items-start gap-2 text-sm">
              <AlertCircle className="size-4 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          </Card>
        )}

        <div className="flex items-center justify-center gap-2 mb-8">
          {[1, 2, 3, 4].map((s) => (
            <div key={s} className={`h-2 rounded-full transition-all ${s === step ? "w-12 bg-primary" : s < step ? "w-8 bg-primary/50" : "w-8 bg-muted"}`} />
          ))}
        </div>

        <form onSubmit={handleSubmit}>
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
                  <Scissors className="size-6 text-primary" />
                  Select Service
                </h2>
                <div className="mb-4 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <div className="flex w-max gap-3 pr-1">
                    {serviceCategories.map((category) => (
                      <button
                        key={category}
                        type="button"
                        onClick={() => setSelectedServiceCategory(category)}
                        className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                          selectedServiceCategory === category ? "border-primary bg-primary/15 text-primary" : "border-border text-foreground/80 hover:bg-secondary"
                        }`}
                      >
                        {category}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredServices.map((service) => (
                    <Card
                      key={service.id}
                      hover
                      className={`cursor-pointer transition-all ${formData.service === String(service.id) ? "border-primary ring-2 ring-primary/20" : ""}`}
                      onClick={() => setFormData((prev) => ({ ...prev, service: String(service.id) }))}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-semibold">{service.name}</h3>
                        {formData.service === String(service.id) && <Check className="size-5 text-primary" />}
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-primary font-bold">{formatRupiah(service.price)}</span>
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Clock className="size-4" />
                          {service.duration_minutes} min
                        </span>
                      </div>
                    </Card>
                  ))}
                  {filteredServices.length === 0 ? (
                    <Card className="md:col-span-2">
                      <p className="text-sm text-muted-foreground">No services found for this category.</p>
                    </Card>
                  ) : null}
                </div>
              </div>
              <Button type="button" onClick={() => setStep(2)} disabled={!formData.service} className="w-full">
                Continue
              </Button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
                  <User className="size-6 text-primary" />
                  Choose Your Barber
                </h2>
                {isLoadingBarbers ? <p className="mb-3 text-sm text-muted-foreground">Loading available barbers...</p> : null}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                  {barbers.map((barber) => (
                    <Card
                      key={barber.id}
                      hover
                      className={`cursor-pointer text-center ${formData.barber === String(barber.id) ? "border-primary ring-2 ring-primary/20" : ""}`}
                      onClick={() => setFormData((prev) => ({ ...prev, barber: String(barber.id) }))}
                    >
                      <div className="size-16 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-3 text-xl font-bold text-primary">
                        {barber.display_name
                          .split(" ")
                          .map((part) => part[0])
                          .join("")
                          .slice(0, 2)}
                      </div>
                      <h3 className="font-semibold mb-1">{barber.display_name}</h3>
                      <div className="flex items-center justify-center gap-1 text-sm text-muted-foreground">
                        <span>⭐</span>
                        <span>{barber.rating.toFixed(1)}</span>
                      </div>
                      {formData.barber === String(barber.id) && <Check className="size-5 text-primary mx-auto mt-2" />}
                    </Card>
                  ))}
                </div>
                {!isLoadingBarbers && barbers.length === 0 ? <p className="mb-6 text-sm text-destructive">Tidak ada barber yang tersedia untuk tanggal ini. Pilih tanggal lain.</p> : null}

                <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
                  <CalendarIcon className="size-6 text-primary" />
                  Select Date
                </h2>
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="mb-4 flex w-full items-center justify-between rounded-xl border border-border bg-input-background px-4 py-2.5 text-left text-foreground transition-all duration-200 hover:border-primary/50 hover:bg-secondary/40 fx-pressable"
                    >
                      <span className={formData.date ? "text-foreground" : "text-muted-foreground"}>{formatDisplayDate(formData.date)}</span>
                      <CalendarIcon className="size-5 text-primary" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={formData.date ? parseDateInputWib(formData.date) : undefined}
                      onSelect={(selectedDate) =>
                        setFormData((prev) => ({
                          ...prev,
                          date: selectedDate ? formatDateInputValue(selectedDate) : "",
                        }))
                      }
                      disabled={(date) => date < getWibTodayStart()}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="flex gap-3">
                <Button type="button" variant="outline" onClick={() => setStep(1)} className="flex-1">
                  Back
                </Button>
                <Button type="button" onClick={() => setStep(3)} disabled={!formData.barber || !formData.date || isLoadingBarbers} className="flex-1">
                  Continue
                </Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
                  <Clock className="size-6 text-primary" />
                  Pick a Time
                </h2>
                {isLoadingAvailability ? <p className="mb-3 text-sm text-muted-foreground">Checking slot availability...</p> : <p className="mb-3 text-sm text-muted-foreground">Muted slots are already booked.</p>}
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {timeSlots.map((time) => {
                    const isUnavailable = isLoadingAvailability || unavailableSlots.has(time);

                    return (
                      <button
                        key={time}
                        type="button"
                        disabled={isUnavailable}
                        onClick={() => setFormData((prev) => ({ ...prev, time }))}
                        title={isUnavailable ? "Jadwal sudah terisi" : "Pilih jadwal"}
                        className={`
                          px-4 py-3 rounded-xl font-medium transition-all
                          ${
                            formData.time === time
                              ? "bg-primary text-primary-foreground shadow-lg"
                              : isUnavailable
                                ? "bg-secondary/40 border border-border text-muted-foreground opacity-70 cursor-not-allowed line-through decoration-2 decoration-muted-foreground/80"
                                : "bg-card border border-border hover:border-primary/50"
                          }
                        `}
                      >
                        {time}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-3">
                <Button type="button" variant="outline" onClick={() => setStep(2)} className="flex-1">
                  Back
                </Button>
                <Button type="button" onClick={() => setStep(4)} disabled={!formData.time} className="flex-1">
                  Continue
                </Button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold mb-4">Your Details</h2>

                <Card className="mb-6 bg-secondary/30">
                  <h3 className="font-semibold mb-3">Booking Summary</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Service:</span>
                      <span className="font-medium">{selectedService?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Barber:</span>
                      <span className="font-medium">{selectedBarber?.display_name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Date:</span>
                      <span className="font-medium">{formData.date}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Time:</span>
                      <span className="font-medium">{formData.time}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-border">
                      <span className="font-semibold">Total:</span>
                      <span className="font-bold text-primary">{selectedService ? formatRupiah(selectedService.price) : "-"}</span>
                    </div>
                  </div>
                </Card>

                {isMemberBooking && memberCustomer ? (
                  <Card className="border-primary/20 bg-primary/5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-semibold mb-3">Your Details</h3>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between gap-6">
                            <span className="text-muted-foreground">Name:</span>
                            <span className="font-medium text-right">{memberCustomer.name}</span>
                          </div>
                          <div className="flex justify-between gap-6">
                            <span className="text-muted-foreground">Phone:</span>
                            <span className="font-medium text-right">{memberCustomer.phone}</span>
                          </div>
                          <div className="flex justify-between gap-6">
                            <span className="text-muted-foreground">Email:</span>
                            <span className="font-medium text-right">{memberCustomer.email ?? memberEmail}</span>
                          </div>
                        </div>
                      </div>
                      <Button asChild variant="outline" size="sm">
                        <Link href="/member/settings">Settings</Link>
                      </Button>
                    </div>
                    <p className="mt-4 text-xs text-muted-foreground">
                      Data diri ada yang salah? perbaiki di{" "}
                      <Link href="/member/settings" className="text-primary hover:underline">
                        settings
                      </Link>
                      .
                    </p>
                  </Card>
                ) : (
                  <div className="space-y-4">
                    <Input label="Full Name" placeholder="John Doe" value={formData.name} onChange={(event) => setFormData((prev) => ({ ...prev, name: event.target.value }))} required />
                    <Input label="Phone Number" type="tel" placeholder="081234567890" value={formData.phone} onChange={(event) => setFormData((prev) => ({ ...prev, phone: event.target.value }))} required />
                    <Input label="Email (optional)" type="email" placeholder="you@example.com" value={formData.email} onChange={(event) => setFormData((prev) => ({ ...prev, email: event.target.value }))} />
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <Button type="button" variant="outline" onClick={() => setStep(3)} className="flex-1">
                  Back
                </Button>
                <Button type="submit" disabled={(isMemberBooking ? !memberCustomer : !formData.name || !formData.phone) || isSubmitting} className="flex-1">
                  {isSubmitting ? "Confirming..." : "Confirm Booking"}
                </Button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
