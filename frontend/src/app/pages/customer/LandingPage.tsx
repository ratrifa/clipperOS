"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Calendar, Clock, Star, Award, Users, Sparkles } from "lucide-react";
import { api, Service } from "@/src/lib/api";
import { formatRupiah } from "@/src/lib/currency";

export function LandingPage() {
  const [services, setServices] = useState<Service[]>([]);

  useEffect(() => {
    let active = true;

    const loadServices = async (): Promise<void> => {
      try {
        const response = await api.public.listServices({ per_page: 3 });
        if (!active) {
          return;
        }

        setServices(response.data.slice(0, 3));
      } catch {
        if (!active) {
          return;
        }

        setServices([]);
      }
    };

    void loadServices();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <section className="relative h-[calc(100vh-4rem)] flex items-center overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img src="https://images.unsplash.com/photo-1759134248487-e8baaf31e33e?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1920" alt="Modern barbershop interior" className="w-full h-full object-cover opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/95 to-background/60" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="max-w-2xl">
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight mb-6">
              Premium Grooming,
              <span className="block text-primary">Masterfully Done</span>
            </h1>
            <p className="text-xl text-foreground/80 mb-8 max-w-xl">Experience the art of traditional barbering with modern precision. Book your appointment in seconds.</p>
            <div className="flex flex-wrap gap-4">
              <Button asChild size="lg" className="h-11 px-5 text-base gap-2">
                <Link href="/book">
                  <Calendar className="size-5" />
                  Book Appointment
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-11 px-5 text-base">
                <Link href="/member">Member Benefits</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-secondary/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">Our Services</h2>
            <p className="text-lg text-muted-foreground">Expert cuts, timeless style</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {services.length > 0
              ? services.map((service) => (
                  <Card key={service.id} hover>
                    <div className="flex items-start justify-between mb-3">
                      <h3 className="font-semibold text-lg">{service.name}</h3>
                      <span className="text-primary font-bold">{formatRupiah(service.price)}</span>
                    </div>
                    <p className="text-muted-foreground text-sm mb-3">{service.description ?? "Professional grooming service."}</p>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="size-4" />
                      {service.duration_minutes} min
                    </div>
                  </Card>
                ))
              : [1, 2, 3].map((item) => (
                  <Card key={item}>
                    <div className="h-6 bg-secondary rounded mb-3" />
                    <div className="h-4 bg-secondary rounded mb-2" />
                    <div className="h-4 bg-secondary rounded w-1/2" />
                  </Card>
                ))}
          </div>

          <div className="text-center mt-8">
            <Button asChild variant="outline">
              <Link href="/book">View All Services</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">Why Clipper os</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {[
              {
                icon: Award,
                title: "Expert Barbers",
                description: "10+ years average experience",
              },
              {
                icon: Star,
                title: "Top Rated",
                description: "4.9/5 from 2,000+ reviews",
              },
              {
                icon: Users,
                title: "Premium Service",
                description: "Personalized grooming experience",
              },
              {
                icon: Sparkles,
                title: "Members Club",
                description: "Earn points and exclusive promos",
              },
            ].map((item, index) => {
              const Icon = item.icon;
              return (
                <div key={index} className="text-center">
                  <div className="inline-flex items-center justify-center size-16 rounded-2xl bg-primary/10 mb-4">
                    <Icon className="size-8 text-primary" />
                  </div>
                  <h3 className="font-semibold mb-2">{item.title}</h3>
                  <p className="text-sm text-muted-foreground">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-20 bg-card border-y border-border">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">Ready for Your Best Look?</h2>
          <p className="text-lg text-muted-foreground mb-8">Book in under 60 seconds. No account required.</p>
          <Button asChild size="lg" className="h-11 px-5 text-base gap-2">
            <Link href="/book">
              <Calendar className="size-5" />
              Book Now
            </Link>
          </Button>
          <p className="text-sm text-muted-foreground mt-6">Create a member account after booking to unlock promos and loyalty points.</p>
        </div>
      </section>
    </div>
  );
}
