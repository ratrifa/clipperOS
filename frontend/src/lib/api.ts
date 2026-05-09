const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api").replace(/\/$/, "");
const SESSION_STORAGE_KEY = "clipperos.auth.session";
const SESSION_EVENT_NAME = "clipperos-auth-session-change";

export type UserRole = "admin" | "barber" | "customer";
export type BookingStatus = "pending" | "confirmed" | "in_progress" | "completed" | "cancelled";
export type SaleStatus = "paid" | "refunded" | "void";
export type PaymentMethod = "cash" | "card" | "transfer" | "ewallet";

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  email_verified_at: string | null;
  customer?: Customer | null;
  barber?: Barber | null;
}

export interface Barber {
  id: number;
  code: string;
  display_name: string;
  phone: string | null;
  rating: number;
  total_bookings: number;
  is_available: boolean;
  bio: string | null;
  user?: User;
}

export interface BarberLeaveRequest {
  id: number;
  barber_id: number;
  start_date: string;
  end_date: string;
  reason: string | null;
  status: "pending" | "approved" | "rejected";
  requested_at: string | null;
  reviewed_at: string | null;
  reviewed_by_user_id: number | null;
  barber?: Barber;
}

export interface BarberWorkSchedule {
  id?: number;
  barber_id?: number;
  day_of_week: number;
  is_off: boolean;
  start_time: string | null;
  end_time: string | null;
}

export interface BarberScheduleOverride {
  id: number;
  barber_id: number;
  date: string;
  is_off: boolean;
  start_time: string | null;
  end_time: string | null;
  note: string | null;
}

export interface BarberReview {
  id: number;
  barber_id: number;
  customer_id: number | null;
  customer_name: string | null;
  rating: number;
  comment: string;
  created_at: string;
  barber?: Barber;
}

export interface BarberCommission {
  id: number;
  barber_id: number;
  service_id: number;
  mode: "percent" | "fixed";
  value: number;
  service?: Service;
}

export interface Customer {
  id: number;
  code: string;
  name: string;
  email: string | null;
  phone: string;
  total_visits: number;
  total_spent: number;
  loyalty_points: number;
  member_since: string | null;
  is_verified: boolean;
  notes: string | null;
  user?: User;
}

export interface Service {
  id: number;
  name: string;
  slug: string | null;
  description: string | null;
  price: number;
  duration_minutes: number;
  category: string;
  is_active: boolean;
  sort_order: number | null;
}

export interface Product {
  id: number;
  name: string;
  sku: string;
  category: string;
  supplier: string | null;
  price: number;
  stock: number;
  min_stock: number;
  is_low_stock: boolean;
  last_restocked_at: string | null;
  is_active: boolean;
}

export interface Promotion {
  id: number;
  code: string;
  name: string;
  type: "percentage" | "fixed";
  value: number;
  min_spend: number;
  max_discount: number | null;
  usage_limit: number | null;
  used_count: number;
  starts_at: string;
  ends_at: string | null;
  is_active: boolean;
  is_currently_available: boolean;
  is_used_by_member?: boolean;
}

export interface Booking {
  id: number;
  booking_number: string;
  status: BookingStatus;
  schedule_at: string;
  end_at: string;
  price: number;
  source: string;
  notes: string | null;
  customer?: Customer;
  barber?: Barber;
  service?: Service;
  created_at: string;
}

export interface BookingAvailability {
  booking_number: string;
  status: BookingStatus;
  schedule_at: string;
  end_at: string;
}

export interface SaleItem {
  id: number;
  item_type: "service" | "product";
  service_id: number | null;
  product_id: number | null;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface Sale {
  id: number;
  sale_number: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  payment_method: PaymentMethod;
  status: SaleStatus;
  sold_at: string;
  notes: string | null;
  customer?: Customer;
  barber?: Barber;
  promotion?: Promotion;
  booking?: Booking;
  cashier?: User;
  items?: SaleItem[];
}

export interface PaginatedResponse<T> {
  data: T[];
  links: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
  meta: {
    current_page: number;
    from: number | null;
    last_page: number;
    links: Array<{ url: string | null; label: string; active: boolean }>;
    path: string;
    per_page: number;
    to: number | null;
    total: number;
  };
}

export interface AuthSession {
  token: string;
  user: User;
}

interface ApiErrorPayload {
  message?: string;
  errors?: Record<string, string[]>;
}

export class ApiError extends Error {
  status: number;
  errors: Record<string, string[]>;

  constructor(message: string, status: number, errors: Record<string, string[]> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function emitSessionChange(): void {
  if (!isBrowser()) {
    return;
  }

  window.dispatchEvent(new Event(SESSION_EVENT_NAME));
}

export function onSessionChange(listener: () => void): () => void {
  if (!isBrowser()) {
    return () => {};
  }

  window.addEventListener(SESSION_EVENT_NAME, listener);

  return () => {
    window.removeEventListener(SESSION_EVENT_NAME, listener);
  };
}

export function getAuthSession(): AuthSession | null {
  if (!isBrowser()) {
    return null;
  }

  const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed.token || !parsed.user) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function setAuthSession(session: AuthSession): void {
  if (!isBrowser()) {
    return;
  }

  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  emitSessionChange();
}

export function clearAuthSession(): void {
  if (!isBrowser()) {
    return;
  }

  window.localStorage.removeItem(SESSION_STORAGE_KEY);
  emitSessionChange();
}

export function getAuthToken(): string | null {
  return getAuthSession()?.token ?? null;
}

function queryString(params?: Record<string, string | number | boolean | null | undefined>): string {
  if (!params) {
    return "";
  }

  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }

    search.set(key, String(value));
  }

  const result = search.toString();
  return result ? `?${result}` : "";
}

async function request<T>(path: string, init: RequestInit = {}, options: { auth?: boolean } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");

  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (options.auth) {
    const token = getAuthToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = (await response.json().catch(() => ({}))) as ApiErrorPayload & T;

  if (!response.ok) {
    throw new ApiError(payload.message ?? `Request failed with status ${response.status}.`, response.status, payload.errors ?? {});
  }

  return payload as T;
}

interface AuthResponse {
  message: string;
  token: string;
  token_type: string;
  data: User;
}

interface DataResponse<T> {
  message?: string;
  data: T;
}

interface PromotionValidationResponse {
  message: string;
  discount: number;
  data: Promotion;
}

interface AdminDashboardResponse {
  data: {
    metrics: {
      todays_revenue: number;
      todays_bookings: number;
      remaining_bookings: number;
      total_customers: number;
      average_service_time: number;
    };
    weekly_revenue: Array<{ day: string; date: string; revenue: number }>;
    popular_services: Array<{ service: string; count: number }>;
    todays_schedule: Booking[];
    low_stock_items: Array<{ id: number; name: string; stock: number; threshold: number }>;
  };
}

interface MemberDashboardResponse {
  data: {
    profile: Customer | null;
    upcoming_bookings: Booking[];
    recent_sales: Sale[];
    available_promotions: Promotion[];
  };
}

interface BarberDashboardResponse {
  data: {
    barber: {
      id: number;
      display_name: string;
      rating: number;
      total_bookings: number;
    } | null;
    metrics: {
      today: number;
      this_week: number;
      minutes_scheduled: number;
    };
    todays_bookings: Booking[];
    this_week_schedule: Booking[];
  };
}

interface ReportsOverviewResponse {
  data: {
    metrics: {
      monthly_revenue: number;
      revenue_change_percentage: number;
      total_bookings: number;
      new_customers: number;
      average_transaction: number;
    };
    monthly_revenue: Array<{ month: string; revenue: number; expenses: number }>;
    barber_performance: Array<{ barber: string; bookings: number; revenue: number }>;
    service_breakdown: Array<{ name: string; value: number }>;
    top_customers: Array<{ name: string; visits: number; spent: number }>;
  };
}

interface CreateBookingPayload {
  customer_id?: number;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  service_id: number;
  barber_id: number;
  schedule_at: string;
  notes?: string;
  source?: "web" | "guest" | "admin" | "pos";
}

interface CreateSalePayload {
  customer_id?: number;
  barber_id?: number;
  booking_id?: number;
  promotion_code?: string;
  payment_method: PaymentMethod;
  status?: SaleStatus;
  tax_rate?: number;
  notes?: string;
  items: Array<{
    type: "service" | "product";
    service_id?: number;
    product_id?: number;
    quantity: number;
  }>;
}

interface CustomerPayload {
  user_id?: number | null;
  name: string;
  email?: string | null;
  phone: string;
  member_since?: string | null;
  is_verified?: boolean;
  notes?: string | null;
}

interface BarberPayload {
  user_id?: number | null;
  display_name: string;
  phone?: string | null;
  rating?: number;
  total_bookings?: number;
  is_available?: boolean;
  bio?: string | null;
  email?: string;
  password?: string;
  is_active?: boolean;
}

interface BarberLeaveRequestPayload {
  barber_id: number;
  start_date: string;
  end_date: string;
  reason?: string | null;
  status?: "pending" | "approved" | "rejected";
}

interface ServicePayload {
  name: string;
  slug?: string | null;
  description?: string | null;
  price: number;
  duration_minutes: number;
  category: string;
  is_active?: boolean;
  sort_order?: number | null;
}

interface ProductPayload {
  name: string;
  sku: string;
  category: string;
  supplier?: string | null;
  price: number;
  stock: number;
  min_stock: number;
  last_restocked_at?: string | null;
  is_active?: boolean;
}

interface PromotionPayload {
  code: string;
  name: string;
  type: "percentage" | "fixed";
  value: number;
  min_spend?: number;
  max_discount?: number | null;
  usage_limit?: number | null;
  starts_at: string;
  ends_at?: string | null;
  is_active?: boolean;
}

export const api = {
  auth: {
    register(payload: { name: string; email: string; phone: string; password: string; password_confirmation: string; device_name?: string }): Promise<AuthResponse> {
      return request<AuthResponse>("/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },

    login(payload: { email: string; password: string; device_name?: string }): Promise<AuthResponse> {
      return request<AuthResponse>("/login", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },

    me(): Promise<DataResponse<User>> {
      return request<DataResponse<User>>("/me", {}, { auth: true });
    },

    logout(): Promise<{ message: string }> {
      return request<{ message: string }>("/logout", { method: "POST" }, { auth: true });
    },

    resendVerification(): Promise<{ message: string }> {
      return request<{ message: string }>("/email/verification-notification", { method: "POST" }, { auth: true });
    },

    updateProfile(payload: { name: string; email: string; phone: string }): Promise<DataResponse<User>> {
      return request<DataResponse<User>>(
        "/me",
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },
  },

  public: {
    listServices(params?: { search?: string; category?: string; per_page?: number }): Promise<PaginatedResponse<Service>> {
      return request<PaginatedResponse<Service>>(`/services${queryString(params)}`);
    },

    listBarbers(params?: { search?: string; per_page?: number; date?: string }): Promise<PaginatedResponse<Barber>> {
      return request<PaginatedResponse<Barber>>(`/barbers${queryString(params)}`);
    },

    listPromotions(params?: { search?: string; per_page?: number }): Promise<PaginatedResponse<Promotion>> {
      return request<PaginatedResponse<Promotion>>(`/promotions${queryString(params)}`);
    },

    validatePromotionCode(code: string, subtotal?: number, customerId?: number): Promise<PromotionValidationResponse> {
      return request<PromotionValidationResponse>(`/promotions/validate${queryString({ code, subtotal, customer_id: customerId })}`);
    },

    listBookingAvailability(params: { date: string; barber_id: number }): Promise<DataResponse<BookingAvailability[]>> {
      return request<DataResponse<BookingAvailability[]>>(`/bookings/availability${queryString(params)}`);
    },

    createBooking(payload: CreateBookingPayload): Promise<DataResponse<Booking>> {
      return request<DataResponse<Booking>>("/bookings", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
  },

  booking: {
    list(params?: { search?: string; status?: string; date?: string; barber_id?: number; per_page?: number }): Promise<PaginatedResponse<Booking>> {
      return request<PaginatedResponse<Booking>>(`/bookings${queryString(params)}`, {}, { auth: true });
    },

    update(
      id: number,
      payload: Partial<{
        customer_id: number;
        service_id: number;
        barber_id: number;
        schedule_at: string;
        status: string;
        notes: string;
        source: string;
      }>,
    ): Promise<DataResponse<Booking>> {
      return request<DataResponse<Booking>>(
        `/bookings/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    delete(id: number): Promise<void> {
      return request<void>(`/bookings/${id}`, { method: "DELETE" }, { auth: true });
    },
  },

  customer: {
    list(params?: { search?: string; verified?: boolean; per_page?: number }): Promise<PaginatedResponse<Customer>> {
      return request<PaginatedResponse<Customer>>(`/customers${queryString(params)}`, {}, { auth: true });
    },

    show(id: number): Promise<Customer> {
      return request<Customer>(`/customers/${id}`, {}, { auth: true });
    },

    create(payload: CustomerPayload): Promise<DataResponse<Customer>> {
      return request<DataResponse<Customer>>(
        "/customers",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    update(id: number, payload: Partial<CustomerPayload>): Promise<DataResponse<Customer>> {
      return request<DataResponse<Customer>>(
        `/customers/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    delete(id: number): Promise<void> {
      return request<void>(`/customers/${id}`, { method: "DELETE" }, { auth: true });
    },
  },

  barber: {
    list(params?: { search?: string; per_page?: number }): Promise<PaginatedResponse<Barber>> {
      return request<PaginatedResponse<Barber>>(`/barbers${queryString(params)}`, {}, { auth: true });
    },

    create(payload: BarberPayload): Promise<DataResponse<Barber>> {
      return request<DataResponse<Barber>>(
        "/barbers",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    update(id: number, payload: Partial<BarberPayload>): Promise<DataResponse<Barber>> {
      return request<DataResponse<Barber>>(
        `/barbers/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    delete(id: number): Promise<void> {
      return request<void>(`/barbers/${id}`, { method: "DELETE" }, { auth: true });
    },
  },

  barberLeaveRequest: {
    list(params?: { barber_id?: number; status?: string; per_page?: number }): Promise<PaginatedResponse<BarberLeaveRequest>> {
      return request<PaginatedResponse<BarberLeaveRequest>>(`/barber-leave-requests${queryString(params)}`, {}, { auth: true });
    },

    create(payload: BarberLeaveRequestPayload): Promise<DataResponse<BarberLeaveRequest>> {
      return request<DataResponse<BarberLeaveRequest>>(
        "/barber-leave-requests",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    update(id: number, payload: Partial<BarberLeaveRequestPayload>): Promise<DataResponse<BarberLeaveRequest>> {
      return request<DataResponse<BarberLeaveRequest>>(
        `/barber-leave-requests/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    delete(id: number): Promise<void> {
      return request<void>(`/barber-leave-requests/${id}`, { method: "DELETE" }, { auth: true });
    },
  },

  barberSchedule: {
    show(barberId: number): Promise<DataResponse<{ barber_id: number; weekly: BarberWorkSchedule[]; overrides: BarberScheduleOverride[] }>> {
      return request<DataResponse<{ barber_id: number; weekly: BarberWorkSchedule[]; overrides: BarberScheduleOverride[] }>>(`/barber-schedules${queryString({ barber_id: barberId })}`, {}, { auth: true });
    },

    updateWeekly(barberId: number, weekly: BarberWorkSchedule[]): Promise<{ message: string }> {
      return request<{ message: string }>(
        `/barbers/${barberId}/work-schedules`,
        {
          method: "PUT",
          body: JSON.stringify({ weekly }),
        },
        { auth: true },
      );
    },

    upsertOverride(barberId: number, payload: { date: string; is_off: boolean; start_time?: string | null; end_time?: string | null; note?: string | null }): Promise<DataResponse<BarberScheduleOverride>> {
      return request<DataResponse<BarberScheduleOverride>>(
        `/barbers/${barberId}/schedule-overrides`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    deleteOverride(overrideId: number): Promise<void> {
      return request<void>(`/barber-schedule-overrides/${overrideId}`, { method: "DELETE" }, { auth: true });
    },
  },

  barberReview: {
    list(params?: { barber_id?: number; rating?: number; per_page?: number }): Promise<PaginatedResponse<BarberReview>> {
      return request<PaginatedResponse<BarberReview>>(`/barber-reviews${queryString(params)}`, {}, { auth: true });
    },

    create(payload: { barber_id: number; customer_id?: number | null; customer_name?: string | null; rating: number; comment: string }): Promise<DataResponse<BarberReview>> {
      return request<DataResponse<BarberReview>>(
        "/barber-reviews",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },
  },

  barberCommission: {
    list(barberId: number): Promise<DataResponse<BarberCommission[]>> {
      return request<DataResponse<BarberCommission[]>>(`/barbers/${barberId}/commissions`, {}, { auth: true });
    },

    upsert(barberId: number, rules: Array<{ service_id: number; mode: "percent" | "fixed"; value: number }>): Promise<DataResponse<BarberCommission[]>> {
      return request<DataResponse<BarberCommission[]>>(
        `/barbers/${barberId}/commissions`,
        {
          method: "PUT",
          body: JSON.stringify({ rules }),
        },
        { auth: true },
      );
    },
  },

  barberPortal: {
    leaveRequestList(params?: { status?: string; per_page?: number }): Promise<PaginatedResponse<BarberLeaveRequest>> {
      return request<PaginatedResponse<BarberLeaveRequest>>(`/barber/leave-requests${queryString(params)}`, {}, { auth: true });
    },

    createLeaveRequest(payload: { start_date: string; end_date: string; reason?: string | null }): Promise<DataResponse<BarberLeaveRequest>> {
      return request<DataResponse<BarberLeaveRequest>>(
        "/barber/leave-requests",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    deleteLeaveRequest(id: number): Promise<void> {
      return request<void>(`/barber/leave-requests/${id}`, { method: "DELETE" }, { auth: true });
    },

    commissions(): Promise<DataResponse<BarberCommission[]>> {
      return request<DataResponse<BarberCommission[]>>("/barber/commissions", {}, { auth: true });
    },
  },

  service: {
    list(params?: { search?: string; category?: string; per_page?: number }): Promise<PaginatedResponse<Service>> {
      return request<PaginatedResponse<Service>>(`/services${queryString(params)}`, {}, { auth: true });
    },

    create(payload: ServicePayload): Promise<DataResponse<Service>> {
      return request<DataResponse<Service>>(
        "/services",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    update(id: number, payload: Partial<ServicePayload>): Promise<DataResponse<Service>> {
      return request<DataResponse<Service>>(
        `/services/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    delete(id: number): Promise<void> {
      return request<void>(`/services/${id}`, { method: "DELETE" }, { auth: true });
    },
  },

  product: {
    list(params?: { search?: string; category?: string; low_stock?: boolean; per_page?: number }): Promise<PaginatedResponse<Product>> {
      return request<PaginatedResponse<Product>>(`/products${queryString(params)}`, {}, { auth: true });
    },

    create(payload: ProductPayload): Promise<DataResponse<Product>> {
      return request<DataResponse<Product>>(
        "/products",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    update(id: number, payload: Partial<ProductPayload>): Promise<DataResponse<Product>> {
      return request<DataResponse<Product>>(
        `/products/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    delete(id: number): Promise<void> {
      return request<void>(`/products/${id}`, { method: "DELETE" }, { auth: true });
    },
  },

  promotion: {
    list(params?: { search?: string; per_page?: number }): Promise<PaginatedResponse<Promotion>> {
      return request<PaginatedResponse<Promotion>>(`/promotions${queryString(params)}`, {}, { auth: true });
    },

    create(payload: PromotionPayload): Promise<DataResponse<Promotion>> {
      return request<DataResponse<Promotion>>(
        "/promotions",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    update(id: number, payload: Partial<PromotionPayload>): Promise<DataResponse<Promotion>> {
      return request<DataResponse<Promotion>>(
        `/promotions/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    delete(id: number): Promise<void> {
      return request<void>(`/promotions/${id}`, { method: "DELETE" }, { auth: true });
    },
  },

  sale: {
    list(params?: { search?: string; status?: string; payment_method?: string; per_page?: number }): Promise<PaginatedResponse<Sale>> {
      return request<PaginatedResponse<Sale>>(`/sales${queryString(params)}`, {}, { auth: true });
    },

    create(payload: CreateSalePayload): Promise<DataResponse<Sale>> {
      return request<DataResponse<Sale>>(
        "/sales",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    update(
      id: number,
      payload: Partial<{
        payment_method: PaymentMethod;
        status: SaleStatus;
        notes: string;
      }>,
    ): Promise<DataResponse<Sale>> {
      return request<DataResponse<Sale>>(
        `/sales/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
        { auth: true },
      );
    },

    delete(id: number): Promise<void> {
      return request<void>(`/sales/${id}`, { method: "DELETE" }, { auth: true });
    },
  },

  dashboard: {
    admin(): Promise<AdminDashboardResponse> {
      return request<AdminDashboardResponse>("/dashboard", {}, { auth: true });
    },

    member(): Promise<MemberDashboardResponse> {
      return request<MemberDashboardResponse>("/member/dashboard", {}, { auth: true });
    },

    barber(): Promise<BarberDashboardResponse> {
      return request<BarberDashboardResponse>("/barber/dashboard", {}, { auth: true });
    },
  },

  report: {
    overview(): Promise<ReportsOverviewResponse> {
      return request<ReportsOverviewResponse>("/reports/overview", {}, { auth: true });
    },
  },
};
