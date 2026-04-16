import type { Metadata } from "next";
import "@/src/styles/index.css";
import { Geist } from "next/font/google";
import { cn } from "@/src/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: "Elite Cuts",
  description:
    "Barbershop management frontend built with Next.js, Tailwind CSS, and shadcn-compatible UI components.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={cn("font-sans", geist.variable)}>
      <body>{children}</body>
    </html>
  );
}
