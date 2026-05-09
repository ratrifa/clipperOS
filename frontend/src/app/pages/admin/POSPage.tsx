"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Plus, Minus, X, User, CreditCard, DollarSign, RefreshCw, Phone } from "lucide-react";
import { api, ApiError, Customer, PaymentMethod, Product, Service } from "@/src/lib/api";
import { ScrollArea } from "../../components/ui/scroll-area";

interface CartItem {
  key: string;
  sourceId: number;
  name: string;
  price: number;
  quantity: number;
  type: "service" | "product";
}

interface CheckoutMemberPointsSummary {
  memberName: string;
  earnedPoints: number;
  totalPoints: number;
}

function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) {
    return "";
  }

  if (digits.startsWith("62")) {
    return digits;
  }

  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }

  if (digits.startsWith("8")) {
    return `62${digits}`;
  }

  return digits;
}

function paymentLabel(method: PaymentMethod) {
  if (method === "cash") return "Cash";
  if (method === "card") return "Card";
  if (method === "transfer") return "Transfer";
  return "E-Wallet";
}

export function POSPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [memberPhone, setMemberPhone] = useState("");

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [activeTab, setActiveTab] = useState<"services" | "products">("services");

  const [submitting, setSubmitting] = useState(false);
  const [saleSuccessMessage, setSaleSuccessMessage] = useState<string | null>(null);
  const [memberPointsSummary, setMemberPointsSummary] = useState<CheckoutMemberPointsSummary | null>(null);

  async function loadData() {
    setLoading(true);

    try {
      setError(null);
      const [serviceResponse, productResponse, customerResponse] = await Promise.all([api.service.list({ per_page: 100 }), api.product.list({ per_page: 100 }), api.customer.list({ per_page: 100 })]);

      setServices(serviceResponse.data.filter((service) => service.is_active));
      setProducts(productResponse.data.filter((product) => product.is_active));
      setCustomers(customerResponse.data);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Gagal memuat data POS.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const addToCart = (item: Service | Product, type: "service" | "product") => {
    const key = `${type}-${item.id}`;

    setCart((prev) => {
      const existing = prev.find((cartItem) => cartItem.key === key);
      if (existing) {
        return prev.map((cartItem) => (cartItem.key === key ? { ...cartItem, quantity: cartItem.quantity + 1 } : cartItem));
      }

      return [
        ...prev,
        {
          key,
          sourceId: item.id,
          name: item.name,
          price: item.price,
          quantity: 1,
          type,
        },
      ];
    });
  };

  const updateQuantity = (key: string, delta: number) => {
    setCart((prev) => prev.map((item) => (item.key === key ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item)).filter((item) => item.quantity > 0));
  };

  const removeItem = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const itemSearchQuery = customerSearch.trim().toLowerCase();

  const filteredServices = useMemo(() => {
    if (!itemSearchQuery) {
      return services;
    }

    return services.filter((service) => service.name.toLowerCase().includes(itemSearchQuery) || service.category.toLowerCase().includes(itemSearchQuery));
  }, [itemSearchQuery, services]);

  const filteredProducts = useMemo(() => {
    const inStockProducts = products.filter((product) => product.stock > 0);

    if (!itemSearchQuery) {
      return inStockProducts;
    }

    return inStockProducts.filter((product) => product.name.toLowerCase().includes(itemSearchQuery) || product.category.toLowerCase().includes(itemSearchQuery));
  }, [itemSearchQuery, products]);

  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.quantity, 0), [cart]);
  const tax = useMemo(() => subtotal * 0.08, [subtotal]);
  const total = subtotal + tax;

  const memberByPhone = useMemo(() => {
    const normalizedInput = normalizePhone(memberPhone);
    if (!normalizedInput) {
      return null;
    }

    return customers.find((customer) => normalizePhone(customer.phone) === normalizedInput) ?? null;
  }, [memberPhone, customers]);

  const earnedPointsPreview = useMemo(() => {
    if (!memberByPhone || total <= 0) {
      return 0;
    }

    return Math.round(total * 0.035);
  }, [memberByPhone, total]);

  const handleCheckout = async () => {
    if (!paymentMethod || cart.length === 0) return;

    setSubmitting(true);
    setError(null);
    setSaleSuccessMessage(null);
    setMemberPointsSummary(null);

    try {
      const checkoutCustomer = selectedCustomer ?? memberByPhone;
      const earnedPoints = checkoutCustomer ? Math.round(total * 0.035) : 0;

      const payload = {
        customer_id: checkoutCustomer?.id,
        payment_method: paymentMethod,
        items: cart.map((item) => ({
          type: item.type,
          service_id: item.type === "service" ? item.sourceId : undefined,
          product_id: item.type === "product" ? item.sourceId : undefined,
          quantity: item.quantity,
        })),
      };

      const response = await api.sale.create(payload);
      setSaleSuccessMessage(checkoutCustomer && earnedPoints > 0 ? `Transaksi berhasil. No: ${response.data.sale_number}. Poin +${earnedPoints} untuk ${checkoutCustomer.name}.` : `Transaksi berhasil. No: ${response.data.sale_number}`);

      if (checkoutCustomer && earnedPoints > 0 && response.data.customer) {
        setMemberPointsSummary({
          memberName: response.data.customer.name,
          earnedPoints,
          totalPoints: response.data.customer.loyalty_points,
        });
      }

      setCart([]);
      setSelectedCustomer(null);
      setCustomerSearch("");
      setMemberPhone("");
      setPaymentMethod(null);

      await loadData();
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Checkout gagal diproses.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="rounded-xl border border-border bg-card p-8 text-muted-foreground">Memuat POS data...</div>;
  }

  return (
    <div className="grid min-h-[calc(100vh-8rem)] grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-4">
        {/* <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Cari customer by nama/telepon/member code..."
              value={customerSearch}
              onChange={(event) => setCustomerSearch(event.target.value)}
              disabled={!!selectedCustomer}
              className="w-full rounded-lg border border-border py-2.5 pl-10 pr-4 text-sm transition focus:border-primary focus:outline-none disabled:bg-secondary/60"
            />
          </div>

          {selectedCustomer ? (
            <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary">
              <User className="h-4 w-4" />
              <span>{selectedCustomer.name}</span>
              <button onClick={() => setSelectedCustomer(null)} className="text-primary/70 hover:text-primary">
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : null}

          {matchedCustomers.length > 0 ? (
            <div className="mt-2 rounded-lg border border-border">
              {matchedCustomers.map((customer) => (
                <button
                  key={customer.id}
                  onClick={() => {
                    setSelectedCustomer(customer);
                    setCustomerSearch(customer.name);
                  }}
                  className="block w-full border-b border-border/60 px-3 py-2 text-left text-sm text-foreground last:border-b-0 hover:bg-secondary/40"
                >
                  <div className="font-medium text-foreground">{customer.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {customer.phone} • #{customer.code}
                  </div>
                </button>
              ))}
            </div>
          ) : null}
        </div> */}

        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Cari produk/servis dari nama atau kategori..."
              value={customerSearch}
              onChange={(event) => setCustomerSearch(event.target.value)}
              className="w-full rounded-lg border border-border py-2.5 pl-10 pr-4 text-sm transition focus:border-primary focus:outline-none"
            />
          </div>
          <div className="mb-4 pt-3 grid grid-cols-2 gap-2">
            <button
              onClick={() => setActiveTab("services")}
              className={`rounded-lg py-2 text-sm font-medium transition ${activeTab === "services" ? "bg-primary text-primary-foreground" : "bg-secondary/60 text-muted-foreground hover:bg-secondary/70"}`}
            >
              Services
            </button>
            <button
              onClick={() => setActiveTab("products")}
              className={`rounded-lg py-2 text-sm font-medium transition ${activeTab === "products" ? "bg-primary text-primary-foreground" : "bg-secondary/60 text-muted-foreground hover:bg-secondary/70"}`}
            >
              Products
            </button>
          </div>
          <ScrollArea className="h-160">
            {activeTab === "services" ? (
            filteredServices.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {filteredServices.map((service) => (
                  <button key={service.id} onClick={() => addToCart(service, "service")} className="rounded-xl border border-border p-3 text-left transition hover:border-primary/40 hover:bg-primary/10">
                    <p className="font-medium text-foreground">{service.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {service.duration_minutes} min • {service.category}
                    </p>
                    <p className="mt-2 text-lg font-semibold text-primary">Rp {Math.round(service.price).toLocaleString("id-ID")}</p>
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Tidak ada service yang cocok dengan pencarian.</div>
            )
          ) : filteredProducts.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredProducts.map((product) => (
                <button key={product.id} onClick={() => addToCart(product, "product")} className="rounded-xl border border-border p-3 text-left transition hover:border-primary/40 hover:bg-primary/10">
                  <p className="font-medium text-foreground">{product.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Stock: {product.stock} • {product.category}
                  </p>
                  <p className="mt-2 text-lg font-semibold text-primary">Rp {Math.round(product.price).toLocaleString("id-ID")}</p>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Tidak ada product yang cocok dengan pencarian.</div>
          )}
          </ScrollArea>
          
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Current Transaction</h3>
            <button onClick={loadData} className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-secondary/40">
              <RefreshCw className="h-3.5 w-3.5" />
              Reload
            </button>
          </div>

          <div className="max-h-64 space-y-2 overflow-y-auto">
            {cart.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">Cart masih kosong.</div>
            ) : (
              cart.map((item) => (
                <div key={item.key} className="rounded-lg border border-border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-foreground">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.type} • Rp {Math.round(item.price).toLocaleString("id-ID")} each
                      </p>
                    </div>
                    <button onClick={() => removeItem(item.key)} className="text-muted-foreground hover:text-destructive">
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-2 flex items-center justify-between">
                    <div className="inline-flex items-center gap-2">
                      <button onClick={() => updateQuantity(item.key, -1)} className="rounded border border-border p-1 hover:bg-secondary/40">
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center text-sm font-medium">{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.key, 1)} className="rounded border border-border p-1 hover:bg-secondary/40">
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <p className="font-semibold text-primary">Rp {Math.round(item.price * item.quantity).toLocaleString("id-ID")}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Nomor HP member (opsional, contoh: 0812 / +62812 / 62812)"
                  value={memberPhone}
                  onChange={(event) => setMemberPhone(event.target.value)}
                  className="w-full rounded-lg border border-border py-2 pl-10 pr-3 text-sm focus:border-primary focus:outline-none disabled:bg-secondary/60"
                />
              </div>
            </div>

            {memberPhone.trim() && memberByPhone ? (
              <p className="mt-1 text-xs text-primary">
                Member ditemukan: {memberByPhone.name}. <br /> Estimasi poin masuk: +{earnedPointsPreview}.
              </p>
            ) : null}
            {memberPhone.trim() && !memberByPhone ? <p className="mt-1 text-xs text-muted-foreground">Nomor belum terdaftar, transaksi tetap bisa diproses tanpa poin member.</p> : null}
          </div>

          <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-medium text-foreground">Rp {Math.round(subtotal).toLocaleString("id-ID")}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tax (8%)</span>
              <span className="font-medium text-foreground">Rp {Math.round(tax).toLocaleString("id-ID")}</span>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
            <span className="font-semibold text-foreground">Total</span>
            <span className="text-2xl font-semibold text-primary">Rp {Math.round(total).toLocaleString("id-ID")}</span>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-sm font-medium text-foreground">Payment Method</p>
            <div className="grid grid-cols-2 gap-2">
              {(["cash", "card", "transfer", "ewallet"] as PaymentMethod[]).map((method) => (
                <button
                  key={method}
                  onClick={() => setPaymentMethod(method)}
                  className={`rounded-lg border px-3 py-2 text-sm transition ${paymentMethod === method ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-secondary/40"}`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {method === "cash" ? <DollarSign className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
                    {paymentLabel(method)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleCheckout}
            disabled={cart.length === 0 || !paymentMethod || submitting}
            className="mt-4 w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Processing..." : "Complete Transaction"}
          </button>

          {saleSuccessMessage ? <p className="mt-2 text-sm text-primary">{saleSuccessMessage}</p> : null}
          {memberPointsSummary ? (
            <div className="mt-2 rounded-lg border border-primary/20 bg-primary/10 p-3 text-sm">
              <p className="font-medium text-primary">Member: {memberPointsSummary.memberName}</p>
              <p className="text-primary/90">Poin transaksi: +{memberPointsSummary.earnedPoints}</p>
              <p className="font-semibold text-primary">Total poin terbaru: {memberPointsSummary.totalPoints}</p>
            </div>
          ) : null}
          {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}
