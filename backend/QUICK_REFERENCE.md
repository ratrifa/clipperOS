# Backend API - Quick Reference Guide

## 🚀 Common Commands

```bash
# Development Setup
composer install
php artisan migrate:fresh --seed
php artisan serve

# Testing
php artisan test
php artisan test --filter=AuthApiTest
php artisan test --coverage

# Tinker Shell (Interactive)
php artisan tinker

# Database
php artisan migrate
php artisan migrate:rollback
php artisan db:seed
php artisan migrate:fresh --seed

# Code Quality
php artisan pint                    # Format code
php artisan pint --dirty           # Format changed files
```

---

## 🔍 Testing Common Scenarios

### Test Specific Feature

```bash
# All booking tests
php artisan test tests/Feature/Feature/BookingApiTest.php

# Single test
php artisan test --filter=test_guest_can_create_booking

# Pattern match
php artisan test --filter=booking
```

### Test with Coverage Report

```bash
php artisan test --coverage
php artisan test --coverage-text
php artisan test --coverage-html=coverage/
```

---

## 📱 API Usage Examples

### Register New User

```bash
curl -X POST http://localhost:8000/api/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john@example.com",
    "phone": "081234567890",
    "password": "Password123!",
    "password_confirmation": "Password123!",
    "device_name": "Mobile"
  }'
```

### Login

```bash
curl -X POST http://localhost:8000/api/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "Password123!",
    "device_name": "Mobile"
  }'
```

### Access Protected Endpoint

```bash
curl http://localhost:8000/api/me \
  -H "Authorization: Bearer {token}"
```

### Create Booking (Guest)

```bash
curl -X POST http://localhost:8000/api/bookings \
  -H "Content-Type: application/json" \
  -d '{
    "customer_name": "Guest User",
    "customer_email": "guest@example.com",
    "customer_phone": "081987654321",
    "service_id": 1,
    "barber_id": 1,
    "schedule_at": "2026-04-20T14:00:00"
  }'
```

### Create Sale (Admin)

```bash
curl -X POST http://localhost:8000/api/sales \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer {admin_token}" \
  -d '{
    "customer_id": 1,
    "payment_method": "card",
    "items": [
      {
        "type": "service",
        "service_id": 1,
        "quantity": 1
      },
      {
        "type": "product",
        "product_id": 1,
        "quantity": 2
      }
    ]
  }'
```

### List With Pagination & Filtering

```bash
# Paginate
curl http://localhost:8000/api/bookings?page=2&per_page=20

# Filter & Search
curl "http://localhost:8000/api/bookings?status=confirmed&date=2026-04-20"
curl "http://localhost:8000/api/customers?search=John&verified=true"

# Sort
curl "http://localhost:8000/api/products?sort=-created_at"
```

---

## 🧪 Test Data Quick Reference

### Admin Credentials

```
Email: admin@clipperos.test
Password: password
Role: Admin
```

### Sample Barbers (All with password: "password")

```
marcus@clipperos.test    - Rating: 4.9 ⭐
daniel@clipperos.test    - Rating: 4.8 ⭐
alex@clipperos.test      - Rating: 4.9 ⭐
```

### Sample Customer

```
Email: john@clipperos.test
Password: password
Role: Customer
Member Since: 8 months ago
```

### Services Available

```
ID 1 - Signature Haircut     $45 (45 min)
ID 2 - Hot Towel Shave      $35 (30 min)
ID 3 - Beard Sculpting      $30 (30 min)
ID 4 - Haircut + Beard      $65 (60 min)
```

### Active Promotions

```
SAVE10     - 10% off (no minimum)
LOYAL10    - $10 off (min $30)
WELCOME15  - 15% off for new customers
WEEKEND20  - $20 off on weekends
```

---

## 🐛 Debugging Tips

### Enable Debug Logs

```php
// In .env
APP_DEBUG=true
LOG_CHANNEL=stack

// Then check logs/laravel.log
tail -f storage/logs/laravel.log
```

### Use Tinker for Quick Queries

```bash
php artisan tinker

# Get a user
>>> User::first()

# Get bookings for today
>>> Booking::whereDate('schedule_at', today())->get()

# Update a record
>>> $user = User::first(); $user->update(['name' => 'New Name']);

# Run migration in reverse
>>> DB::statement('ROLLBACK')
```

### Create a Test Booking Manually

```bash
php artisan tinker

>>> $barber = Barber::first();
>>> $service = Service::first();
>>> $customer = Customer::first();
>>> Booking::create([
    'customer_id' => $customer->id,
    'barber_id' => $barber->id,
    'service_id' => $service->id,
    'schedule_at' => now()->addDay(),
    'end_at' => now()->addDay()->addMinutes(45),
    'status' => 'confirmed',
    'price' => $service->price,
  ])
```

---

## 📊 Database Tips

### Reset Database

```bash
php artisan migrate:fresh --seed
```

### Check Database Size

```bash
# In Tinker
>>> DB::select("SELECT * FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = 'clipperos'")
```

### Query Performance

```bash
# Enable query logging (in routes/api.php or anywhere)
DB::enableQueryLog();
// ... your code ...
dd(DB::getQueryLog());
```

---

## 🔧 Common Issues & Solutions

### CORS Issues

```
Check bootstrap/app.php middleware configuration
Make sure frontend is in allowed origins
```

### Token Expired

```
Current format does NOT expire
But can be manually revoked:
  - User logs out (token deleted)
  - Admin can delete user's tokens
```

### Database Lock

```bash
# Fresh start
php artisan migrate:fresh --seed

# Specific table reset
php artisan migrate:refresh --path=/database/migrations/2026_04_14_063857_create_bookings_table.php
```

### Relationship Issues

```bash
# In Tinker, check relationships
>>> $booking = Booking::first();
>>> $booking->customer       # Should load customer
>>> $booking->customer->user # Should load user through customer
```

---

## 📈 Performance Optimization

### N+1 Query Prevention

Always eager load relationships:

```php
// BAD
Booking::all()->each(fn($b) => $b->customer->name)

// GOOD
Booking::with('customer')->get()

// BETTER
Booking::with('customer.user', 'barber.user', 'service')->get()
```

### Index Key Columns

Ensure all commonly queried fields are indexed in migrations:

```php
$table->index('status');
$table->index('customer_id');
$table->index('barber_id');
```

---

## 🛠️ Development Workflow

1. **Create new feature** → Add test first (TDD style)
2. **Write endpoint logic** → Make test pass
3. **Add validation** → Verify error cases
4. **Test locally** → `php artisan serve`
5. **Check with cURL** → Verify response format
6. **Run full test suite** → `php artisan test`
7. **Commit changes** → Version control

---

## 📚 Key Files Reference

```
backend/
├── app/
│   ├── Http/
│   │   ├── Controllers/Api/        ← API logic
│   │   ├── Middleware/             ← Auth & roles
│   │   └── Resources/              ← Response formatting
│   ├── Models/                     ← Database models
│   └── Traits/                     ← Reusable logic
├── database/
│   ├── migrations/                 ← Schema
│   ├── factories/                  ← Test data generators
│   └── seeders/                    ← Initial data
├── routes/
│   └── api.php                     ← All endpoints
├── tests/
│   └── Feature/
│       └── Feature/                ← API tests
└── config/                         ← Configuration
```

---

**Last Updated**: April 14, 2026
**Status**: ✅ Production Ready
