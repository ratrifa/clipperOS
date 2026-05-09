"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Clock, DollarSign, Trash2, RefreshCw, Plus, X } from "lucide-react";
import { api, ApiError, Service } from "@/src/lib/api";

export function ServiceManagement() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    duration_minutes: "",
    category: "",
  });

  async function loadServices(showRefresh = false) {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      setError(null);
      const response = await api.service.list({
        per_page: 100,
        search: searchTerm.trim() || undefined,
      });
      setServices(response.data);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal memuat data layanan.";
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadServices(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm]);

  const categories = useMemo(() => {
    return ["all", ...new Set(services.map((service) => service.category).filter(Boolean))];
  }, [services]);

  const filteredServices = useMemo(() => {
    if (selectedCategory === "all") return services;
    return services.filter((service) => service.category === selectedCategory);
  }, [selectedCategory, services]);

  const stats = useMemo(() => {
    const totalServices = filteredServices.length;
    const activeServices = filteredServices.filter((service) => service.is_active).length;
    const averagePrice = totalServices > 0 ? Math.round(filteredServices.reduce((sum, service) => sum + service.price, 0) / totalServices) : 0;
    const averageDuration = totalServices > 0 ? Math.round(filteredServices.reduce((sum, service) => sum + service.duration_minutes, 0) / totalServices) : 0;

    return { totalServices, activeServices, averagePrice, averageDuration };
  }, [filteredServices]);

  const handleToggleActive = async (service: Service) => {
    setUpdatingId(service.id);
    try {
      const response = await api.service.update(service.id, { is_active: !service.is_active });
      setServices((prev) => prev.map((item) => (item.id === service.id ? { ...item, is_active: response.data.is_active } : item)));
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal mengubah status service.";
      window.alert(message);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (service: Service) => {
    const confirmed = window.confirm(`Hapus service ${service.name}?`);
    if (!confirmed) return;

    setDeletingId(service.id);
    try {
      await api.service.delete(service.id);
      setServices((prev) => prev.filter((item) => item.id !== service.id));
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal menghapus service.";
      window.alert(message);
    } finally {
      setDeletingId(null);
    }
  };

  const handleCreateService = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const response = await api.service.create({
        name: formData.name.trim(),
        description: formData.description.trim() || null,
        price: Number(formData.price),
        duration_minutes: Number(formData.duration_minutes),
        category: formData.category.trim(),
        is_active: true,
      });

      setServices((prev) => [response.data, ...prev]);
      setFormData({
        name: "",
        description: "",
        price: "",
        duration_minutes: "",
        category: "",
      });
      setShowForm(false);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal membuat service.";
      setFormError(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="rounded-xl border border-border bg-card p-8 text-muted-foreground">Memuat data layanan...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-foreground">Service Management</h1>
        <p className="mt-1 text-sm text-muted-foreground">Kelola layanan, durasi, dan status aktif.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Total Services</p>
          <p className="mt-2 text-3xl font-semibold text-foreground">{stats.totalServices}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Active Services</p>
          <p className="mt-2 text-3xl font-semibold text-primary">{stats.activeServices}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Avg. Price</p>
          <p className="mt-2 text-3xl font-semibold text-primary">Rp {stats.averagePrice.toLocaleString("id-ID")}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Avg. Duration</p>
          <p className="mt-2 text-3xl font-semibold text-foreground">{stats.averageDuration} min</p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Cari layanan atau kategori..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="w-full rounded-lg border border-border py-2.5 pl-10 pr-4 text-sm transition focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <select value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)} className="rounded-lg border border-border px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none">
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category === "all" ? "Semua kategori" : category}
                </option>
              ))}
            </select>

            <button onClick={() => loadServices(true)} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-foreground transition hover:bg-secondary/40">
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>

            <button onClick={() => setShowForm(true)} className="inline-flex items-center gap-2 rounded-lg border border-border bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90">
              <Plus className="h-4 w-4" />
              Create
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>{filteredServices.length} service</span>
          {error ? <span className="font-medium text-destructive">{error}</span> : null}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredServices.length === 0 ? (
            <div className="col-span-full rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">Tidak ada service untuk filter saat ini.</div>
          ) : (
            filteredServices.map((service) => (
              <div key={service.id} className="rounded-xl border border-border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-foreground">{service.name}</h3>
                    <span className="mt-1 inline-flex rounded-full bg-primary/15 px-2.5 py-1 text-xs font-medium text-primary">{service.category}</span>
                  </div>
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${service.is_active ? "bg-primary/15 text-primary" : "bg-secondary/60 text-muted-foreground"}`}>{service.is_active ? "Active" : "Inactive"}</span>
                </div>

                <p className="mt-3 min-h-12 text-sm text-muted-foreground">{service.description ?? "Tanpa deskripsi"}</p>

                <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-4 text-sm">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    <span>{service.duration_minutes} min</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-primary">
                    <DollarSign className="h-4 w-4" />
                    <span className="text-lg font-semibold">{Math.round(service.price).toLocaleString("id-ID")}</span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleToggleActive(service)}
                    disabled={updatingId === service.id}
                    className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-foreground transition hover:bg-secondary/40 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {updatingId === service.id ? "Updating..." : service.is_active ? "Set Inactive" : "Set Active"}
                  </button>
                  <button
                    onClick={() => handleDelete(service)}
                    disabled={deletingId === service.id}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-destructive/30 px-3 py-2 text-xs font-medium text-destructive transition hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {deletingId === service.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="rounded-xl border border-border bg-card p-6 shadow-lg w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Buat Service Baru</h2>
              <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && <div className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{formError}</div>}

            <form onSubmit={handleCreateService} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Nama Layanan</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  placeholder="Contoh: Signature Haircut"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Kategori</label>
                <input
                  type="text"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  placeholder="Contoh: Haircut"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Harga (Rp)</label>
                <input
                  type="number"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  placeholder="45000"
                  min="0"
                  step="1000"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Durasi (menit)</label>
                <input
                  type="number"
                  value={formData.duration_minutes}
                  onChange={(e) => setFormData({ ...formData, duration_minutes: e.target.value })}
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  placeholder="45"
                  min="15"
                  step="15"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Deskripsi</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  placeholder="Deskripsi layanan (opsional)"
                  rows={3}
                />
              </div>

              <div className="flex gap-2 pt-4">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition hover:bg-secondary/40">
                  Batal
                </button>
                <button type="submit" disabled={submitting} className="flex-1 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60">
                  {submitting ? "Membuat..." : "Buat Service"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
