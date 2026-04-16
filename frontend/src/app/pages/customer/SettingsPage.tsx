"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Mail, Save, ShieldCheck, IdCard, Award, Clock3 } from "lucide-react";
import { api, ApiError, getAuthSession, onSessionChange, setAuthSession, type User as AuthUser } from "@/src/lib/api";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { toast } from "sonner";

function readApiError(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return "Something went wrong. Please try again.";
  }

  const firstFieldError = Object.values(error.errors)[0]?.[0];
  return firstFieldError ?? error.message;
}

export function SettingsPage() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isResendingVerification, setIsResendingVerification] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
  });

  useEffect(() => {
    const sync = async (): Promise<void> => {
      const session = getAuthSession();

      if (!session) {
        setCurrentUser(null);
        setIsLoading(false);
        return;
      }

      setCurrentUser(session.user);
      setFormData({
        name: session.user.name,
        email: session.user.email,
        phone: session.user.phone ?? "",
      });

      try {
        const freshUser = (await api.auth.me()).data;
        setCurrentUser(freshUser);
        setFormData({
          name: freshUser.name,
          email: freshUser.email,
          phone: freshUser.phone ?? "",
        });
      } catch {
        // Keep session-backed values if refresh fails.
      } finally {
        setIsLoading(false);
      }
    };

    void sync();
    return onSessionChange(() => {
      void sync();
    });
  }, []);

  const refreshSession = async (): Promise<void> => {
    const session = getAuthSession();
    if (!session) {
      return;
    }

    const freshUser = (await api.auth.me()).data;
    setAuthSession({
      token: session.token,
      user: freshUser,
    });
    setCurrentUser(freshUser);
    setFormData({
      name: freshUser.name,
      email: freshUser.email,
      phone: freshUser.phone ?? "",
    });
  };

  const handleStartEdit = (): void => {
    setMessage(null);
    setErrorMessage(null);
    setIsEditingProfile(true);
  };

  const handleCancelEdit = (): void => {
    if (currentUser) {
      setFormData({
        name: currentUser.name,
        email: currentUser.email,
        phone: currentUser.phone ?? "",
      });
    }

    setMessage(null);
    setErrorMessage(null);
    setIsEditingProfile(false);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setMessage(null);
    setErrorMessage(null);

    if (isSaving) {
      return;
    }

    setIsSaving(true);

    try {
      const response = await api.auth.updateProfile({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
      });

      const session = getAuthSession();
      if (session) {
        setAuthSession({
          token: session.token,
          user: response.data,
        });
      }

      setCurrentUser(response.data);
      setMessage(response.data.email_verified_at ? "Profile updated." : "Profile updated. Please verify your new email address.");
      toast.success("Profile updated successfully.");
      setIsEditingProfile(false);
    } catch (error) {
      const errorText = readApiError(error);
      setErrorMessage(errorText);
      toast.error(errorText);
    } finally {
      setIsSaving(false);
    }
  };

  const handleResendVerification = async (): Promise<void> => {
    setErrorMessage(null);
    setMessage(null);

    if (isResendingVerification) {
      return;
    }

    setIsResendingVerification(true);

    try {
      const response = await api.auth.resendVerification();
      setMessage(response.message);
      toast.success(response.message);
    } catch (error) {
      const errorText = readApiError(error);
      setErrorMessage(errorText);
      toast.error(errorText);
    } finally {
      setIsResendingVerification(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen py-12">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10 xl:px-12 2xl:px-16">
          <Card>
            <p className="text-muted-foreground">Loading settings...</p>
          </Card>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen py-12">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10 xl:px-12 2xl:px-16">
          <Card>
            <h1 className="text-2xl font-bold mb-2">Member Settings</h1>
            <p className="text-muted-foreground mb-4">Please sign in to manage your profile.</p>
            <Button asChild>
              <Link href="/auth">Sign In</Link>
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  if (currentUser.role !== "customer") {
    return (
      <div className="min-h-screen py-12">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10 xl:px-12 2xl:px-16">
          <Card>
            <h1 className="text-2xl font-bold mb-2">Member Settings</h1>
            <p className="text-muted-foreground mb-4">Your account is signed in as {currentUser.role}. Open the correct dashboard.</p>
            <Button asChild>
              <Link href="/member">Open Member Dashboard</Link>
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  const emailVerified = Boolean(currentUser.email_verified_at);
  const memberProfile = currentUser.customer ?? null;
  const loyaltyPoints = memberProfile?.loyalty_points ?? 0;
  const memberTier = loyaltyPoints >= 2000 ? "Platinum" : loyaltyPoints >= 1000 ? "Gold" : loyaltyPoints >= 500 ? "Silver" : "Bronze";
  const verificationText = emailVerified
    ? `Verified on ${new Date(currentUser.email_verified_at ?? "").toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })}`
    : "Email needs verification";
  const verificationHelperText = emailVerified ? "Your email is active and ready for member promos." : "Verify your email to unlock promo and booking notifications.";

  return (
    <div className="min-h-screen py-12">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10 xl:px-12 2xl:px-16 space-y-6">
        <div>
          <div>
            <h1 className="text-3xl font-bold mb-2">Member Settings</h1>
            <p className="text-muted-foreground">Update your saved profile details and keep your email verification in sync. Dashboard shortcut is available in the top navbar.</p>
          </div>
        </div>

        {errorMessage && (
          <Card className="border-destructive/40 bg-destructive/10 text-destructive">
            <div className="flex items-start gap-2 text-sm">
              <AlertCircle className="size-4 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          </Card>
        )}

        {message && (
          <Card className="border-primary/30 bg-primary/10 text-primary">
            <div className="flex items-start gap-2 text-sm">
              <CheckCircle2 className="size-4 mt-0.5" />
              <span>{message}</span>
            </div>
          </Card>
        )}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.3fr_1fr] xl:grid-rows-[auto_auto]">
          <div className="order-1 xl:order-2 xl:col-start-2 xl:row-span-2 xl:self-start">
            <div className="grid grid-cols-1 gap-6">
              <Card className="border-primary/20 bg-gradient-to-br from-primary/10 via-background to-primary/5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">Member Overview</p>
                    <h2 className="text-xl font-semibold mb-1">{currentUser.name}</h2>
                    <p className="text-sm text-muted-foreground">A quick snapshot of your member identity and verification status.</p>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background/80 px-3 py-1 text-xs font-medium text-foreground">
                    <ShieldCheck className="size-3.5 text-primary" />
                    {verificationText}
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
                  <div className="rounded-2xl border border-border bg-background/80 p-4">
                    <div className="mb-3 inline-flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <IdCard className="size-5" />
                    </div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Member Code</p>
                    <p className="mt-1 font-semibold">{memberProfile?.code ?? "-"}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Your identifier for bookings and support.</p>
                  </div>

                  <div className="rounded-2xl border border-border bg-background/80 p-4">
                    <div className="mb-3 inline-flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Award className="size-5" />
                    </div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Member Tier</p>
                    <p className="mt-1 font-semibold">{memberTier}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Based on {loyaltyPoints} loyalty points.</p>
                  </div>

                  <div className="rounded-2xl border border-border bg-background/80 p-4">
                    <div className="mb-3 inline-flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Clock3 className="size-5" />
                    </div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Last Verification</p>
                    <p className="mt-1 font-semibold">{verificationText}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Use settings to keep your account details current.</p>
                  </div>
                </div>
              </Card>

              <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-semibold mb-2 flex items-center gap-2">
                      <Mail className="size-5 text-primary" />
                      Email Verification
                    </h2>
                    <p className="text-sm text-muted-foreground">If you change your email, the new address will need to be verified again.</p>
                  </div>
                  <Button type="button" variant="outline" onClick={handleResendVerification} disabled={isResendingVerification || emailVerified}>
                    {isResendingVerification ? "Sending..." : emailVerified ? "Verified" : "Resend Verification"}
                  </Button>
                </div>
                <p className="mt-4 text-xs text-muted-foreground">You can resend the verification link from here after updating your email address.</p>
              </Card>
            </div>
          </div>

          <Card className="order-3 self-start xl:order-1 xl:col-start-1 xl:row-span-2">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold mb-1">Profile Details</h2>
                <p className="text-sm text-muted-foreground">{isEditingProfile ? "Update the name, phone number, or email associated with your member account." : "Preview your saved profile details. Click Change to edit."}</p>
              </div>

              {!isEditingProfile && (
                <Button type="button" variant="outline" onClick={handleStartEdit}>
                  Change
                </Button>
              )}
            </div>

            {isEditingProfile ? (
              <form onSubmit={handleSubmit} className="space-y-4 animate-in fade-in duration-300">
                <Input label="Full Name" value={formData.name} onChange={(event) => setFormData((prev) => ({ ...prev, name: event.target.value }))} required />
                <Input label="Phone Number" type="tel" value={formData.phone} onChange={(event) => setFormData((prev) => ({ ...prev, phone: event.target.value }))} required />

                <div className="space-y-2">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <label className="text-sm font-medium text-foreground">Email</label>
                    <div className="flex flex-col items-start gap-1 sm:items-end">
                      <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${emailVerified ? "bg-primary/10 text-primary" : "bg-amber-500/10 text-amber-700"}`}>
                        <ShieldCheck className="size-3.5" />
                        {emailVerified ? "Email verified" : "Email not verified"}
                      </span>
                      <p className="text-xs text-muted-foreground sm:text-right">{verificationHelperText}</p>
                    </div>
                  </div>

                  <Input type="email" value={formData.email} onChange={(event) => setFormData((prev) => ({ ...prev, email: event.target.value }))} required />
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <Button type="submit" className="w-full sm:flex-1" disabled={isSaving}>
                    <Save className="size-4" />
                    {isSaving ? "Saving..." : "Save Changes"}
                  </Button>
                  <Button type="button" variant="outline" className="w-full sm:flex-1" onClick={handleCancelEdit}>
                    Cancel
                  </Button>
                  <Button type="button" variant="outline" className="w-full sm:flex-1" onClick={() => void refreshSession()}>
                    Reload Profile
                  </Button>
                </div>
              </form>
            ) : (
              <div className="space-y-3 animate-in fade-in duration-300">
                <div className="rounded-xl border border-border bg-background/70 px-4 py-3">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Full Name</p>
                  <p className="mt-1 font-medium text-foreground">{currentUser.name}</p>
                </div>

                <div className="rounded-xl border border-border bg-background/70 px-4 py-3">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Phone Number</p>
                  <p className="mt-1 font-medium text-foreground">{currentUser.phone ?? "-"}</p>
                </div>

                <div className="rounded-xl border border-border bg-background/70 px-4 py-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Email</p>
                    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${emailVerified ? "bg-primary/10 text-primary" : "bg-amber-500/10 text-amber-700"}`}>
                      <ShieldCheck className="size-3.5" />
                      {emailVerified ? "Email verified" : "Email not verified"}
                    </span>
                  </div>
                  <p className="mt-1 font-medium text-foreground">{currentUser.email}</p>
                  <p className="mt-2 text-xs text-muted-foreground">{verificationHelperText}</p>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
