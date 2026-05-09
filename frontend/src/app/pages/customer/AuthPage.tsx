"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Button } from "../../components/ui/Button";
import { Scissors, Mail, Lock, User, Phone, CheckCircle, AlertCircle } from "lucide-react";
import { api, ApiError, clearAuthSession, getAuthSession, onSessionChange, setAuthSession, User as AuthUser } from "@/src/lib/api";

function getDashboardPath(role: AuthUser["role"]): string {
  if (role === "admin") {
    return "/admin";
  }

  if (role === "barber") {
    return "/barber";
  }

  return "/member";
}

function readApiError(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return "Unexpected error. Please try again.";
  }

  const firstFieldError = Object.values(error.errors)[0]?.[0];
  return firstFieldError ?? error.message;
}

export function AuthPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [mode, setMode] = useState<"login" | "register" | "verify">("login");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResendingVerification, setIsResendingVerification] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    passwordConfirmation: "",
  });

  useEffect(() => {
    const sync = (): void => {
      const session = getAuthSession();
      setCurrentUser(session?.user ?? null);
    };

    sync();
    return onSessionChange(sync);
  }, []);

  useEffect(() => {
    const session = getAuthSession();
    if (!session) {
      return;
    }

    router.replace(getDashboardPath(session.user.role));
  }, [router]);

  const titleText = useMemo(() => {
    if (mode === "login") {
      return "Welcome Back";
    }

    return "Create Account";
  }, [mode]);

  const subtitleText = useMemo(() => {
    if (mode === "login") {
      return "Sign in to access your benefits";
    }

    return "Join to unlock exclusive perks";
  }, [mode]);

  const shouldShowConfirmationUpsell = searchParams.get("from") === "confirmation";

  useEffect(() => {
    if (shouldShowConfirmationUpsell) {
      setMode("register");
    }
  }, [shouldShowConfirmationUpsell]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);

    try {
      if (mode === "register") {
        const response = await api.auth.register({
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          password: formData.password,
          password_confirmation: formData.passwordConfirmation,
          device_name: "web",
        });

        setAuthSession({
          token: response.token,
          user: response.data,
        });

        setMode("verify");
        setStatusMessage("Account created. Please verify your email to unlock all member features.");
        return;
      }

      const response = await api.auth.login({
        email: formData.email,
        password: formData.password,
        device_name: "web",
      });

      setAuthSession({
        token: response.token,
        user: response.data,
      });

      router.push(getDashboardPath(response.data.role));
    } catch (error) {
      setErrorMessage(readApiError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async (): Promise<void> => {
    setErrorMessage(null);
    setStatusMessage(null);

    if (isResendingVerification) {
      return;
    }

    setIsResendingVerification(true);

    try {
      const response = await api.auth.resendVerification();
      setStatusMessage(response.message ?? "Verification email has been resent.");
    } catch (error) {
      setErrorMessage(readApiError(error));
    } finally {
      setIsResendingVerification(false);
    }
  };

  if (currentUser) {
    return (
      <div className="min-h-screen py-12 flex items-center justify-center">
        <div className="w-full max-w-md px-4">
          <Card>
            <h2 className="text-xl font-semibold mb-2">You are already signed in</h2>
            <p className="text-sm text-muted-foreground mb-4">Redirecting your account to the correct dashboard.</p>
            <div className="space-y-2">
              <Button type="button" className="w-full" onClick={() => router.push(getDashboardPath(currentUser.role))}>
                Continue to Dashboard
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  clearAuthSession();
                  setCurrentUser(null);
                }}
              >
                Sign out and use another account
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-12 flex items-center justify-center">
      <div className="w-full max-w-md px-4">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center size-16 rounded-2xl bg-primary mb-4">
            <Scissors className="size-8 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold">Clipper os</h1>
        </div>

        {mode === "verify" ? (
          <Card>
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center size-16 rounded-full bg-primary/20 mb-4">
                <Mail className="size-8 text-primary" />
              </div>
              <h2 className="text-xl font-semibold mb-2">Verify Your Email</h2>
              <p className="text-sm text-muted-foreground">
                We sent a verification link to
                <br />
                <span className="font-medium text-foreground">{formData.email}</span>
              </p>
            </div>

            {(errorMessage || statusMessage) && (
              <div className={`mb-4 p-3 rounded-xl border text-sm ${errorMessage ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-primary/40 bg-primary/10 text-primary"}`}>
                <div className="flex items-start gap-2">
                  {errorMessage ? <AlertCircle className="size-4 mt-0.5" /> : <CheckCircle className="size-4 mt-0.5" />}
                  <span>{errorMessage ?? statusMessage}</span>
                </div>
              </div>
            )}

            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-secondary/30 border border-border">
                <p className="text-sm text-muted-foreground">Verify your email to unlock:</p>
                <ul className="mt-3 space-y-2 text-sm">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-4 text-primary" />
                    <span>Exclusive promotions</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-4 text-primary" />
                    <span>Loyalty points on every visit</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-4 text-primary" />
                    <span>Booking history and preferences</span>
                  </li>
                </ul>
              </div>

              <Button type="button" variant="outline" className="w-full" onClick={handleResendVerification} disabled={isResendingVerification}>
                {isResendingVerification ? "Sending..." : "Resend Verification Email"}
              </Button>

              <Button type="button" className="w-full" onClick={() => router.push("/member")}>
                Continue to Member Dashboard
              </Button>

              <button type="button" onClick={() => setMode("login")} className="w-full text-sm text-muted-foreground hover:text-foreground">
                Back to Login
              </button>
            </div>
          </Card>
        ) : (
          <Card>
            <div className="mb-6">
              <div className="flex gap-2 p-1 bg-secondary/50 rounded-xl mb-6">
                <button type="button" onClick={() => setMode("login")} className={`flex-1 py-2 rounded-lg transition-all font-medium ${mode === "login" ? "bg-background shadow-sm" : "text-muted-foreground"}`}>
                  Login
                </button>
                <button type="button" onClick={() => setMode("register")} className={`flex-1 py-2 rounded-lg transition-all font-medium ${mode === "register" ? "bg-background shadow-sm" : "text-muted-foreground"}`}>
                  Register
                </button>
              </div>

              <h2 className="text-xl font-semibold">{titleText}</h2>
              <p className="text-sm text-muted-foreground mt-1">{subtitleText}</p>
              {shouldShowConfirmationUpsell && mode === "register" && <p className="text-xs text-primary mt-2">Create an account to save booking history and earn loyalty points.</p>}
            </div>

            {errorMessage && (
              <div className="mb-4 p-3 rounded-xl border border-destructive/40 bg-destructive/10 text-destructive text-sm flex items-start gap-2">
                <AlertCircle className="size-4 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && <Input label="Full Name" placeholder="John Doe" value={formData.name} onChange={(event) => setFormData((prev) => ({ ...prev, name: event.target.value }))} required />}

              <Input label="Email" type="email" placeholder="you@example.com" value={formData.email} onChange={(event) => setFormData((prev) => ({ ...prev, email: event.target.value }))} required />

              {mode === "register" && <Input label="Phone Number" type="tel" placeholder="081234567890" value={formData.phone} onChange={(event) => setFormData((prev) => ({ ...prev, phone: event.target.value }))} required />}

              <Input label="Password" type="password" placeholder="••••••••" value={formData.password} onChange={(event) => setFormData((prev) => ({ ...prev, password: event.target.value }))} required />

              {mode === "register" && (
                <Input label="Confirm Password" type="password" placeholder="••••••••" value={formData.passwordConfirmation} onChange={(event) => setFormData((prev) => ({ ...prev, passwordConfirmation: event.target.value }))} required />
              )}

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? (mode === "login" ? "Signing In..." : "Creating Account...") : mode === "login" ? "Sign In" : "Create Account"}
              </Button>

              {mode === "register" && <p className="text-xs text-muted-foreground text-center">By creating an account, you agree to our Terms of Service and Privacy Policy.</p>}
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
