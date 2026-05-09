"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, AlertCircle, Package, RefreshCw, Plus, Trash2, X } from "lucide-react";
import { api, ApiError, Product } from "@/src/lib/api";

export function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    sku: "",
    category: "",
    supplier: "",
    price: "",
    stock: "",
    min_stock: "",
  });

  async function loadProducts(showRefresh = false) {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      setError(null);
      const response = await api.product.list({
        per_page: 100,
        search: searchTerm.trim() || undefined,
      });
      setProducts(response.data);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal memuat data inventory.";
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadProducts(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm]);

  const categories = useMemo(() => {
    return ["all", ...new Set(products.map((item) => item.category).filter(Boolean))];
  }, [products]);

  const filteredProducts = useMemo(() => {
    let result = products;

    if (filterCategory !== "all") {
      result = result.filter((item) => item.category === filterCategory);
    }

    if (onlyLowStock) {
      result = result.filter((item) => item.stock <= item.min_stock);
    }

    return result;
  }, [products, filterCategory, onlyLowStock]);

  const stats = useMemo(() => {
    const lowStockItems = products.filter((item) => item.stock <= item.min_stock);
    const totalValue = products.reduce((sum, item) => sum + item.stock * item.price, 0);

    return {
      totalProducts: products.length,
      lowStockCount: lowStockItems.length,
      totalValue,
      totalCategories: categories.length - 1,
      lowStockItems,
    };
  }, [categories.length, products]);

  const handleRestock = async (product: Product) => {
    const quantityText = window.prompt(`Tambah stok untuk ${product.name}:`, "10");
    if (!quantityText) return;

    const quantity = Number.parseInt(quantityText, 10);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      window.alert("Jumlah restock harus angka positif.");
      return;
    }

    setUpdatingId(product.id);
    try {
      const response = await api.product.update(product.id, {
        stock: product.stock + quantity,
        last_restocked_at: new Date().toISOString(),
      });

      setProducts((prev) => prev.map((item) => (item.id === product.id ? response.data : item)));
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal melakukan restock.";
      window.alert(message);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (product: Product) => {
    const confirmed = window.confirm(`Hapus produk ${product.name}?`);
    if (!confirmed) return;

    setDeletingId(product.id);
    try {
      await api.product.delete(product.id);
      setProducts((prev) => prev.filter((item) => item.id !== product.id));
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal menghapus produk.";
      window.alert(message);
    } finally {
      setDeletingId(null);
    }
  };

  const handleCreateProduct = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const response = await api.product.create({
        name: formData.name.trim(),
        sku: formData.sku.trim(),
        category: formData.category.trim(),
        supplier: formData.supplier.trim() || null,
        price: Number(formData.price),
        stock: Number(formData.stock),
        min_stock: Number(formData.min_stock),
        is_active: true,
      });

      setProducts((prev) => [response.data, ...prev]);
      setFormData({
        name: "",
        sku: "",
        category: "",
        supplier: "",
        price: "",
        stock: "",
        min_stock: "",
      });
      setShowForm(false);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal membuat produk.";
      setFormError(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="rounded-xl border border-border bg-card p-8 text-muted-foreground">Memuat data inventory...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-foreground">Inventory Management</h1>
        <p className="mt-1 text-sm text-muted-foreground">Pantau stok produk dan lakukan restock cepat.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Total Products</p>
          <p className="mt-2 text-3xl font-semibold text-foreground">{stats.totalProducts}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Low Stock Items</p>
          <p className="mt-2 text-3xl font-semibold text-destructive">{stats.lowStockCount}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Inventory Value</p>
          <p className="mt-2 text-3xl font-semibold text-primary">Rp {Math.round(stats.totalValue).toLocaleString("id-ID")}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Categories</p>
          <p className="mt-2 text-3xl font-semibold text-foreground">{stats.totalCategories}</p>
        </div>
      </div>

      {stats.lowStockItems.length > 0 ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-5 w-5 text-destructive" />
            <div>
              <p className="font-medium text-destructive">Low Stock Alert</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {stats.lowStockItems.map((item) => (
                  <span key={item.id} className="inline-flex rounded-full border border-destructive/30 bg-card px-2.5 py-1 text-xs text-destructive">
                    {item.name} ({item.stock} left)
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Cari produk, SKU, supplier..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="w-full rounded-lg border border-border py-2.5 pl-10 pr-4 text-sm transition focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <select value={filterCategory} onChange={(event) => setFilterCategory(event.target.value)} className="rounded-lg border border-border px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none">
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category === "all" ? "Semua kategori" : category}
                </option>
              ))}
            </select>

            <button
              onClick={() => setOnlyLowStock((prev) => !prev)}
              className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition ${onlyLowStock ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-border text-foreground hover:bg-secondary/40"}`}
            >
              Low Stock
            </button>

            <button onClick={() => loadProducts(true)} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-foreground transition hover:bg-secondary/40">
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
          <span>{filteredProducts.length} produk</span>
          {error ? <span className="font-medium text-destructive">{error}</span> : null}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Harga</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    Tidak ada produk untuk filter saat ini.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const isLowStock = product.stock <= product.min_stock;

                  return (
                    <tr key={product.id} className="border-b border-border/60 text-sm text-foreground">
                      <td className="px-4 py-3 font-medium text-foreground">
                        <div className="flex items-center gap-2">
                          <Package className="h-4 w-4 text-muted-foreground" />
                          {product.name}
                        </div>
                      </td>
                      <td className="px-4 py-3">{product.category}</td>
                      <td className="px-4 py-3 font-mono text-xs">{product.sku}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className={isLowStock ? "font-semibold text-destructive" : "font-semibold text-foreground"}>{product.stock}</span>
                          <span className="text-muted-foreground">(min {product.min_stock})</span>
                          {isLowStock ? <AlertCircle className="h-4 w-4 text-destructive" /> : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-primary">Rp {Math.round(product.price).toLocaleString("id-ID")}</td>
                      <td className="px-4 py-3">{product.supplier ?? "-"}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => handleRestock(product)}
                            disabled={updatingId === product.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-primary/30 px-3 py-1.5 text-xs font-medium text-primary transition hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            {updatingId === product.id ? "Restocking..." : "Restock"}
                          </button>

                          <button
                            onClick={() => handleDelete(product)}
                            disabled={deletingId === product.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-medium text-destructive transition hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {deletingId === product.id ? "Deleting..." : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="rounded-xl border border-border bg-card p-6 shadow-lg w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Tambah Produk Baru</h2>
              <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && <div className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{formError}</div>}

            <form onSubmit={handleCreateProduct} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Nama Produk</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  placeholder="Contoh: Pomade - Classic Hold"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">SKU</label>
                <input
                  type="text"
                  value={formData.sku}
                  onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  placeholder="PRD-001"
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
                  placeholder="Hair Products"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Supplier</label>
                <input
                  type="text"
                  value={formData.supplier}
                  onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  placeholder="Barber Supplies Co. (opsional)"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Harga (Rp)</label>
                  <input
                    type="number"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    placeholder="18000"
                    min="0"
                    step="1000"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Stok</label>
                  <input
                    type="number"
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    placeholder="10"
                    min="0"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Min. Stok</label>
                <input
                  type="number"
                  value={formData.min_stock}
                  onChange={(e) => setFormData({ ...formData, min_stock: e.target.value })}
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  placeholder="5"
                  min="0"
                  required
                />
              </div>

              <div className="flex gap-2 pt-4">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition hover:bg-secondary/40">
                  Batal
                </button>
                <button type="submit" disabled={submitting} className="flex-1 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60">
                  {submitting ? "Membuat..." : "Tambah Produk"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
