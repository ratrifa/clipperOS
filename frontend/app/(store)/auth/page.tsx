import { Suspense } from "react";
import { AuthPage } from "@/src/app/pages/customer/AuthPage";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-zinc-500">Loading...</div>}>
      <AuthPage />
    </Suspense>
  );
}
