# ClipperOS Backend API

Backend ini dibuat dengan Laravel untuk kebutuhan aplikasi barbershop `codex-clipperOS`. API menggunakan MySQL sebagai database utama dan auth token memakai Laravel Sanctum sebagai paket resmi bawaan ekosistem Laravel.

## Fitur Utama

- Auth API: register, login, logout, profile, reset password, email verification
- CRUD admin: customers, barbers, services, products, promotions
- Booking API untuk guest, customer, barber, dan admin
- POS / sales API dengan promo code dan pengurangan stok produk
- Dashboard admin, dashboard customer, dan dashboard barber
- Report overview untuk revenue, performa barber, breakdown layanan, dan top customers

## Setup

1. Install dependency:

```bash
composer install
```

2. Copy env dan sesuaikan koneksi MySQL:

```bash
copy .env.example .env
```

3. Generate app key:

```bash
php artisan key:generate
```

4. Buat database MySQL, misalnya `clipperos`, lalu jalankan:

```bash
php artisan migrate:fresh --seed
```

5. Jalankan server:

```bash
php artisan serve
```

## Default Seeded Accounts

- Admin: `admin@clipperos.test` / `password`
- Customer: `john@clipperos.test` / `password`
- Barber: `marcus@clipperos.test` / `password`

## Endpoint Ringkas

- `POST /api/register`
- `POST /api/login`
- `POST /api/forgot-password`
- `POST /api/reset-password`
- `GET /api/me`
- `GET /api/services`
- `GET /api/barbers`
- `GET /api/promotions`
- `GET /api/promotions/validate?code=SAVE10&subtotal=100`
- `POST /api/bookings`
- `GET /api/dashboard`
- `GET /api/reports/overview`

## Testing

```bash
php artisan test
```

Catatan: `.env.example` sudah diset ke MySQL sesuai kebutuhan project. File `.env` lokal saat ini bisa kamu sesuaikan dengan kredensial database yang ada di mesinmu.
