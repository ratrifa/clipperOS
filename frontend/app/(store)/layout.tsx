import { RootLayout } from "@/src/app/layouts/RootLayout";

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RootLayout>{children}</RootLayout>;
}
