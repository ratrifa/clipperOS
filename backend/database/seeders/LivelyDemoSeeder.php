<?php

namespace Database\Seeders;

use App\Models\Barber;
use App\Models\BarberCommission;
use App\Models\BarberLeaveRequest;
use App\Models\BarberReview;
use App\Models\BarberScheduleOverride;
use App\Models\BarberWorkSchedule;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Promotion;
use App\Models\Sale;
use App\Models\Service;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class LivelyDemoSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::query()->where('role', User::ROLE_ADMIN)->first();
        $barbers = Barber::query()->get();

        if (! $admin || $barbers->isEmpty()) {
            $this->command?->warn('LivelyDemoSeeder skipped: run DemoDataSeeder first.');

            return;
        }

        $this->seedExtraServices();
        $this->seedExtraProducts();
        $this->seedExtraPromotions();
        $this->seedExtraCustomers();

        $services = Service::query()->where('is_active', true)->get();
        $products = Product::query()->where('is_active', true)->get();
        $promotions = Promotion::query()->active()->get();
        $customers = Customer::query()->get();

        if ($services->isEmpty() || $customers->isEmpty()) {
            $this->command?->warn('LivelyDemoSeeder skipped: no services or customers available.');

            return;
        }

        $this->seedBarberWorkSchedules($barbers);
        $this->seedBarberScheduleOverrides($barbers);
        $this->seedBarberCommissions($barbers, $services);
        $this->seedBarberReviews($barbers, $customers);
        $this->seedBarberLeaveRequests($barbers, $admin);

        $this->seedBookings($barbers, $customers, $services);
        $completedBookings = Booking::query()
            ->where('status', Booking::STATUS_COMPLETED)
            ->where('schedule_at', '>=', now()->subDays(45))
            ->latest('schedule_at')
            ->get();

        $this->seedSales($admin, $completedBookings, $services, $products, $promotions);

        Customer::query()->get()->each->refreshMetrics();
        Barber::query()->get()->each->refreshMetrics();
    }

    private function seedExtraServices(): void
    {
        $services = [
            ['name' => 'Signature Haircut', 'description' => 'Precision cut with consultation, wash, and style.', 'price' => 85000, 'duration_minutes' => 45, 'category' => 'Haircut', 'sort_order' => 1],
            ['name' => 'Hot Towel Shave', 'description' => 'Traditional straight razor shave with hot towel treatment.', 'price' => 70000, 'duration_minutes' => 30, 'category' => 'Shave', 'sort_order' => 2],
            ['name' => 'Beard Sculpting', 'description' => 'Precision trimming and shaping with finishing oil.', 'price' => 65000, 'duration_minutes' => 30, 'category' => 'Beard', 'sort_order' => 3],
            ['name' => 'Haircut + Beard Combo', 'description' => 'Complete grooming package for regulars.', 'price' => 135000, 'duration_minutes' => 60, 'category' => 'Combo', 'sort_order' => 4],
            ['name' => 'Fade + Line Up', 'description' => 'Sharp fade with detailed line-up for a clean modern look.', 'price' => 95000, 'duration_minutes' => 50, 'category' => 'Haircut', 'sort_order' => 5],
            ['name' => 'Kids Haircut', 'description' => 'Comfortable haircut package for younger customers.', 'price' => 70000, 'duration_minutes' => 35, 'category' => 'Haircut', 'sort_order' => 6],
            ['name' => 'Hair Coloring Basic', 'description' => 'Single-tone coloring package using premium color.', 'price' => 220000, 'duration_minutes' => 90, 'category' => 'Coloring', 'sort_order' => 7],
            ['name' => 'Highlight Coloring', 'description' => 'Subtle highlight coloring for dimension and style.', 'price' => 260000, 'duration_minutes' => 120, 'category' => 'Coloring', 'sort_order' => 8],
            ['name' => 'Curly Perm', 'description' => 'Natural curly perm with shape customization.', 'price' => 400000, 'duration_minutes' => 120, 'category' => 'Perm', 'sort_order' => 9],
            ['name' => 'Down Perm', 'description' => 'Down perm treatment for a neat and sleek hairstyle.', 'price' => 100000, 'duration_minutes' => 60, 'category' => 'Perm', 'sort_order' => 10],
            ['name' => 'Scalp Detox Treatment', 'description' => 'Deep cleansing treatment for healthier scalp.', 'price' => 150000, 'duration_minutes' => 60, 'category' => 'Treatment', 'sort_order' => 11],
            ['name' => 'Hair Spa Premium', 'description' => 'Relaxing hair spa treatment to restore texture and shine.', 'price' => 180000, 'duration_minutes' => 75, 'category' => 'Treatment', 'sort_order' => 12],
        ];

        foreach ($services as $row) {
            Service::query()->updateOrCreate(
                ['name' => $row['name']],
                $row + ['is_active' => true]
            );
        }
    }

    private function seedExtraProducts(): void
    {
        $products = [
            ['name' => 'Pomade - Classic Hold', 'sku' => 'PRD-001', 'category' => 'Hair Products', 'supplier' => 'Barber Supplies Co.', 'price' => 85000, 'stock' => 25, 'min_stock' => 10],
            ['name' => 'Shaving Cream', 'sku' => 'PRD-002', 'category' => 'Shaving Products', 'supplier' => 'Premium Grooming', 'price' => 65000, 'stock' => 24, 'min_stock' => 12],
            ['name' => 'Beard Oil', 'sku' => 'PRD-003', 'category' => 'Beard Products', 'supplier' => 'Beard Masters', 'price' => 75000, 'stock' => 20, 'min_stock' => 10],
            ['name' => 'Sea Salt Spray', 'sku' => 'PRD-004', 'category' => 'Hair Products', 'supplier' => 'Urban Men Care', 'price' => 70000, 'stock' => 18, 'min_stock' => 8],
            ['name' => 'Matte Clay', 'sku' => 'PRD-005', 'category' => 'Hair Products', 'supplier' => 'Urban Men Care', 'price' => 90000, 'stock' => 22, 'min_stock' => 10],
            ['name' => 'After Shave Balm', 'sku' => 'PRD-006', 'category' => 'Shaving Products', 'supplier' => 'Premium Grooming', 'price' => 55000, 'stock' => 19, 'min_stock' => 8],
            ['name' => 'Anti-Dandruff Shampoo', 'sku' => 'PRD-007', 'category' => 'Hair Care', 'supplier' => 'Scalp Science', 'price' => 95000, 'stock' => 16, 'min_stock' => 8],
            ['name' => 'Keratin Conditioner', 'sku' => 'PRD-008', 'category' => 'Hair Care', 'supplier' => 'Scalp Science', 'price' => 110000, 'stock' => 14, 'min_stock' => 6],
        ];

        foreach ($products as $row) {
            Product::query()->updateOrCreate(
                ['sku' => $row['sku']],
                $row + [
                    'is_active' => true,
                    'last_restocked_at' => now()->subDays(rand(1, 20)),
                ]
            );
        }
    }

    private function seedExtraPromotions(): void
    {
        $promotions = [
            [
                'code' => 'WORKDAY15',
                'name' => 'Workday Grooming 15%',
                'type' => Promotion::TYPE_PERCENTAGE,
                'value' => 15,
                'min_spend' => 100000,
                'max_discount' => 45000,
                'usage_limit' => 250,
                'starts_at' => now()->subWeeks(1),
                'ends_at' => now()->addWeeks(5),
                'is_active' => true,
            ],
            [
                'code' => 'BEARD25K',
                'name' => 'Beard Care Cashback',
                'type' => Promotion::TYPE_FIXED,
                'value' => 25000,
                'min_spend' => 120000,
                'max_discount' => null,
                'usage_limit' => 180,
                'starts_at' => now()->subWeeks(2),
                'ends_at' => now()->addWeeks(6),
                'is_active' => true,
            ],
            [
                'code' => 'NEWLOOK20',
                'name' => 'New Look Weekend 20%',
                'type' => Promotion::TYPE_PERCENTAGE,
                'value' => 20,
                'min_spend' => 150000,
                'max_discount' => 60000,
                'usage_limit' => 140,
                'starts_at' => now()->subDays(3),
                'ends_at' => now()->addWeeks(3),
                'is_active' => true,
            ],
        ];

        foreach ($promotions as $row) {
            Promotion::query()->updateOrCreate(
                ['code' => $row['code']],
                $row
            );
        }
    }

    private function seedExtraCustomers(): void
    {
        $memberProfiles = [
            ['name' => 'Rafi Pratama', 'email' => 'rafi@clipperos.test', 'phone' => '081100000003'],
            ['name' => 'Kevin Saputra', 'email' => 'kevin@clipperos.test', 'phone' => '081100000004'],
            ['name' => 'Dimas Wijaya', 'email' => 'dimas@clipperos.test', 'phone' => '081100000005'],
            ['name' => 'Arga Putra', 'email' => 'arga@clipperos.test', 'phone' => '081100000006'],
            ['name' => 'Rizky Akbar', 'email' => 'rizky@clipperos.test', 'phone' => '081100000007'],
        ];

        foreach ($memberProfiles as $index => $profile) {
            $user = User::query()->updateOrCreate(
                ['email' => $profile['email']],
                [
                    'name' => $profile['name'],
                    'phone' => $profile['phone'],
                    'password' => Hash::make('password'),
                    'role' => User::ROLE_CUSTOMER,
                    'is_active' => true,
                    'email_verified_at' => now(),
                ]
            );

            Customer::query()->updateOrCreate(
                ['user_id' => $user->id],
                [
                    'name' => $profile['name'],
                    'email' => $profile['email'],
                    'phone' => $profile['phone'],
                    'member_since' => now()->subMonths(2 + $index)->toDateString(),
                    'is_verified' => true,
                ]
            );
        }

        $guestProfiles = [
            ['name' => 'Andi Kusuma', 'email' => 'andi.guest@example.com', 'phone' => '081200000010'],
            ['name' => 'Bima Nanda', 'email' => null, 'phone' => '081200000011'],
            ['name' => 'Cahyo Prasetyo', 'email' => 'cahyo.guest@example.com', 'phone' => '081200000012'],
            ['name' => 'Eko Gunawan', 'email' => null, 'phone' => '081200000013'],
            ['name' => 'Farhan Maulana', 'email' => 'farhan.guest@example.com', 'phone' => '081200000014'],
            ['name' => 'Galih Ramadhan', 'email' => null, 'phone' => '081200000015'],
        ];

        foreach ($guestProfiles as $index => $profile) {
            Customer::query()->updateOrCreate(
                ['phone' => $profile['phone']],
                [
                    'name' => $profile['name'],
                    'email' => $profile['email'],
                    'member_since' => now()->subMonths(1 + $index)->toDateString(),
                    'is_verified' => filled($profile['email']),
                ]
            );
        }
    }

    private function seedBarberWorkSchedules(EloquentCollection $barbers): void
    {
        foreach ($barbers->values() as $barberIndex => $barber) {
            $offDay = (($barberIndex + 5) % 7) + 1;

            foreach (range(1, 7) as $dayOfWeek) {
                $isOff = $dayOfWeek === $offDay;
                $start = $dayOfWeek === 6 ? '10:00:00' : '09:00:00';
                $end = $dayOfWeek === 6 ? '18:00:00' : '19:00:00';

                BarberWorkSchedule::query()->updateOrCreate(
                    [
                        'barber_id' => $barber->id,
                        'day_of_week' => $dayOfWeek,
                    ],
                    [
                        'is_off' => $isOff,
                        'start_time' => $isOff ? null : $start,
                        'end_time' => $isOff ? null : $end,
                    ]
                );
            }
        }
    }

    private function seedBarberScheduleOverrides(EloquentCollection $barbers): void
    {
        foreach ($barbers->values() as $barberIndex => $barber) {
            $offDate = now()->addDays(5 + $barberIndex)->toDateString();
            $adjustedDate = now()->addDays(10 + $barberIndex)->toDateString();

            $offOverride = BarberScheduleOverride::query()
                ->where('barber_id', $barber->id)
                ->whereDate('date', $offDate)
                ->first();

            if ($offOverride) {
                $offOverride->update([
                    'is_off' => true,
                    'start_time' => null,
                    'end_time' => null,
                    'note' => 'Personal day (seeded sample).',
                ]);
            } else {
                BarberScheduleOverride::query()->create([
                    'barber_id' => $barber->id,
                    'date' => $offDate,
                    'is_off' => true,
                    'start_time' => null,
                    'end_time' => null,
                    'note' => 'Personal day (seeded sample).',
                ]);
            }

            $adjustedOverride = BarberScheduleOverride::query()
                ->where('barber_id', $barber->id)
                ->whereDate('date', $adjustedDate)
                ->first();

            if ($adjustedOverride) {
                $adjustedOverride->update([
                    'is_off' => false,
                    'start_time' => '11:00:00',
                    'end_time' => '20:00:00',
                    'note' => 'Adjusted shift for demand spike.',
                ]);
            } else {
                BarberScheduleOverride::query()->create([
                    'barber_id' => $barber->id,
                    'date' => $adjustedDate,
                    'is_off' => false,
                    'start_time' => '11:00:00',
                    'end_time' => '20:00:00',
                    'note' => 'Adjusted shift for demand spike.',
                ]);
            }
        }
    }

    private function seedBarberCommissions(EloquentCollection $barbers, EloquentCollection $services): void
    {
        foreach ($barbers->values() as $barberIndex => $barber) {
            foreach ($services->values() as $serviceIndex => $service) {
                $isFixed = (($barberIndex + $serviceIndex) % 4) === 0;

                BarberCommission::query()->updateOrCreate(
                    [
                        'barber_id' => $barber->id,
                        'service_id' => $service->id,
                    ],
                    [
                        'mode' => $isFixed ? BarberCommission::MODE_FIXED : BarberCommission::MODE_PERCENT,
                        'value' => $isFixed
                            ? (15000 + (($serviceIndex % 4) * 5000))
                            : (18 + (($barberIndex + $serviceIndex) % 12)),
                    ]
                );
            }
        }
    }

    private function seedBarberReviews(EloquentCollection $barbers, EloquentCollection $customers): void
    {
        $reviewComments = [
            'Pelayanannya ramah dan hasil potongannya rapih banget.',
            'Barber sangat detail dan ngerti style yang diminta.',
            'Tempat nyaman, hasil sesuai ekspektasi.',
            'Datang tepat waktu, proses cepat, hasil mantap.',
            'Coloring-nya rapi dan tidak merusak rambut.',
            'Sangat recommended untuk haircut dan beard trim.',
            'Hasil fade bersih, bakal balik lagi.',
            'Barber komunikatif dan kasih saran yang cocok.',
        ];

        foreach ($barbers as $barber) {
            $targetCount = 10;
            $existingCount = BarberReview::query()->where('barber_id', $barber->id)->count();
            $toCreate = max(0, $targetCount - $existingCount);

            for ($i = 0; $i < $toCreate; $i++) {
                $customer = $customers->random();

                BarberReview::query()->create([
                    'barber_id' => $barber->id,
                    'customer_id' => $customer->id,
                    'customer_name' => $customer->name,
                    'rating' => collect([4.3, 4.5, 4.7, 4.8, 4.9, 5.0])->random(),
                    'comment' => $reviewComments[array_rand($reviewComments)],
                ]);
            }

            $averageRating = (float) BarberReview::query()->where('barber_id', $barber->id)->avg('rating');
            if ($averageRating > 0) {
                $barber->update(['rating' => round($averageRating, 2)]);
            }
        }
    }

    private function seedBarberLeaveRequests(EloquentCollection $barbers, User $admin): void
    {
        foreach ($barbers->values() as $barberIndex => $barber) {
            $approvedStart = now()->subDays(14 + $barberIndex)->toDateString();
            $approvedEnd = now()->subDays(13 + $barberIndex)->toDateString();
            $pendingStart = now()->addDays(18 + $barberIndex)->toDateString();
            $pendingEnd = now()->addDays(19 + $barberIndex)->toDateString();
            $rejectedStart = now()->addDays(8 + $barberIndex)->toDateString();
            $rejectedEnd = now()->addDays(9 + $barberIndex)->toDateString();

            BarberLeaveRequest::query()->firstOrCreate(
                [
                    'barber_id' => $barber->id,
                    'start_date' => $approvedStart,
                    'end_date' => $approvedEnd,
                ],
                [
                    'reason' => 'Family event',
                    'status' => BarberLeaveRequest::STATUS_APPROVED,
                    'requested_at' => now()->subDays(20 + $barberIndex),
                    'reviewed_at' => now()->subDays(19 + $barberIndex),
                    'reviewed_by_user_id' => $admin->id,
                ]
            );

            BarberLeaveRequest::query()->firstOrCreate(
                [
                    'barber_id' => $barber->id,
                    'start_date' => $pendingStart,
                    'end_date' => $pendingEnd,
                ],
                [
                    'reason' => 'Planned personal leave',
                    'status' => BarberLeaveRequest::STATUS_PENDING,
                    'requested_at' => now()->subDays(2),
                ]
            );

            BarberLeaveRequest::query()->firstOrCreate(
                [
                    'barber_id' => $barber->id,
                    'start_date' => $rejectedStart,
                    'end_date' => $rejectedEnd,
                ],
                [
                    'reason' => 'Schedule conflict request',
                    'status' => BarberLeaveRequest::STATUS_REJECTED,
                    'requested_at' => now()->subDays(7),
                    'reviewed_at' => now()->subDays(6),
                    'reviewed_by_user_id' => $admin->id,
                ]
            );
        }
    }

    private function seedBookings(EloquentCollection $barbers, EloquentCollection $customers, EloquentCollection $services): void
    {
        $targetBookings = 180;
        $currentBookings = Booking::query()->count();
        $toCreate = max(0, $targetBookings - $currentBookings);

        if ($toCreate === 0) {
            return;
        }

        $slotHours = [9, 10, 11, 13, 14, 15, 16, 17];
        $dayOffsets = range(-21, 21);

        for ($i = 0; $i < $toCreate; $i++) {
            $service = $services->random();
            $barber = $barbers->random();
            $customer = $customers->random();
            $dayOffset = $dayOffsets[$i % count($dayOffsets)];
            $slotHour = $slotHours[$i % count($slotHours)];
            $minute = ($i % 2) === 0 ? 0 : 30;

            $startAt = now()->copy()->addDays($dayOffset)->setTime($slotHour, $minute);
            $status = $this->resolveBookingStatus($dayOffset, $i);

            Booking::query()->create([
                'customer_id' => $customer->id,
                'barber_id' => $barber->id,
                'service_id' => $service->id,
                'schedule_at' => $startAt,
                'end_at' => $startAt->copy()->addMinutes($service->duration_minutes),
                'status' => $status,
                'price' => $service->price,
                'source' => collect(['web', 'guest', 'admin'])->random(),
                'notes' => $status === Booking::STATUS_CANCELLED ? 'Cancelled by customer request.' : null,
            ]);
        }
    }

    private function resolveBookingStatus(int $dayOffset, int $index): string
    {
        if ($dayOffset < -1) {
            return ($index % 8 === 0)
                ? Booking::STATUS_CANCELLED
                : Booking::STATUS_COMPLETED;
        }

        if ($dayOffset === -1) {
            return ($index % 3 === 0)
                ? Booking::STATUS_IN_PROGRESS
                : Booking::STATUS_COMPLETED;
        }

        if ($dayOffset === 0) {
            return collect([
                Booking::STATUS_CONFIRMED,
                Booking::STATUS_IN_PROGRESS,
                Booking::STATUS_COMPLETED,
            ])->random();
        }

        return collect([
            Booking::STATUS_PENDING,
            Booking::STATUS_CONFIRMED,
        ])->random();
    }

    private function seedSales(
        User $admin,
        EloquentCollection $completedBookings,
        EloquentCollection $services,
        EloquentCollection $products,
        EloquentCollection $promotions
    ): void {
        $targetSales = 120;
        $currentSales = Sale::query()->count();
        $toCreate = max(0, $targetSales - $currentSales);

        if ($toCreate === 0) {
            return;
        }

        $existingBookingSaleIds = Sale::query()
            ->whereNotNull('booking_id')
            ->pluck('booking_id')
            ->all();

        $bookingCandidates = $completedBookings
            ->reject(fn (Booking $booking) => in_array($booking->id, $existingBookingSaleIds, true))
            ->values();

        for ($i = 0; $i < $toCreate; $i++) {
            $booking = $bookingCandidates->shift();
            $items = [];

            if ($booking) {
                $service = $services->firstWhere('id', $booking->service_id);
                $serviceName = $service?->name ?? 'Service';
                $servicePrice = (float) ($service?->price ?? $booking->price);

                $items[] = [
                    'item_type' => 'service',
                    'service_id' => $booking->service_id,
                    'product_id' => null,
                    'name' => $serviceName,
                    'quantity' => 1,
                    'unit_price' => $servicePrice,
                    'line_total' => $servicePrice,
                ];

                if ($products->isNotEmpty() && rand(0, 100) <= 60) {
                    $product = $products->random();
                    $quantity = rand(1, 2);
                    $lineTotal = $quantity * (float) $product->price;

                    $items[] = [
                        'item_type' => 'product',
                        'service_id' => null,
                        'product_id' => $product->id,
                        'name' => $product->name,
                        'quantity' => $quantity,
                        'unit_price' => (float) $product->price,
                        'line_total' => $lineTotal,
                    ];
                }
            } else {
                $service = $services->random();
                $items[] = [
                    'item_type' => 'service',
                    'service_id' => $service->id,
                    'product_id' => null,
                    'name' => $service->name,
                    'quantity' => 1,
                    'unit_price' => (float) $service->price,
                    'line_total' => (float) $service->price,
                ];

                if ($products->isNotEmpty()) {
                    $product = $products->random();
                    $quantity = rand(1, 2);
                    $lineTotal = $quantity * (float) $product->price;
                    $items[] = [
                        'item_type' => 'product',
                        'service_id' => null,
                        'product_id' => $product->id,
                        'name' => $product->name,
                        'quantity' => $quantity,
                        'unit_price' => (float) $product->price,
                        'line_total' => $lineTotal,
                    ];
                }
            }

            $subtotal = collect($items)->sum('line_total');
            $promotion = ($promotions->isNotEmpty() && rand(0, 100) <= 35) ? $promotions->random() : null;
            $discount = $promotion ? (float) $promotion->discountFor((float) $subtotal) : 0.0;
            $tax = round(($subtotal - $discount) * 0.08, 2);
            $total = round($subtotal - $discount + $tax, 2);

            $sale = Sale::query()->create([
                'customer_id' => $booking?->customer_id,
                'barber_id' => $booking?->barber_id,
                'booking_id' => $booking?->id,
                'promotion_id' => $promotion?->id,
                'cashier_id' => $admin->id,
                'subtotal' => round((float) $subtotal, 2),
                'discount' => round($discount, 2),
                'tax' => $tax,
                'total' => $total,
                'payment_method' => collect(['cash', 'card', 'transfer', 'ewallet'])->random(),
                'status' => Sale::STATUS_PAID,
                'sold_at' => $booking
                    ? $booking->schedule_at->copy()->addMinutes(rand(35, 120))
                    : now()->subDays(rand(0, 28))->setTime(rand(9, 20), rand(0, 59)),
                'notes' => $booking ? 'Completed booking checkout.' : 'Walk-in POS transaction.',
            ]);

            $sale->items()->createMany($items);

            if ($promotion) {
                $promotion->increment('used_count');
            }

            foreach ($items as $item) {
                if ($item['item_type'] !== 'product' || ! $item['product_id']) {
                    continue;
                }

                $productModel = $products->firstWhere('id', $item['product_id']);
                if (! $productModel) {
                    continue;
                }

                $newStock = max(0, $productModel->stock - $item['quantity']);
                $productModel->update(['stock' => $newStock]);
            }
        }
    }
}
