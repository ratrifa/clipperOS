import { BarberLayout } from "@/src/app/layouts/BarberLayout";

export default function BarberRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <BarberLayout>{children}</BarberLayout>;
}
