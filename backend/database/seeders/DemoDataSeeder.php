<?php

namespace Database\Seeders;

use App\Models\Barber;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Promotion;
use App\Models\Sale;
use App\Models\Service;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DemoDataSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $admin = User::updateOrCreate(
            ['email' => 'admin@clipperos.test'],
            [
                'name' => 'Admin ClipperOS',
                'phone' => '081100000001',
                'password' => Hash::make('password'),
                'role' => User::ROLE_ADMIN,
                'is_active' => true,
                'email_verified_at' => now(),
            ]
        );

        $memberUser = User::updateOrCreate(
            ['email' => 'john@clipperos.test'],
            [
                'name' => 'John Smith',
                'phone' => '081100000002',
                'password' => Hash::make('password'),
                'role' => User::ROLE_CUSTOMER,
                'is_active' => true,
                'email_verified_at' => now(),
            ]
        );

        $memberCustomer = Customer::updateOrCreate(
            ['user_id' => $memberUser->id],
            [
                'name' => $memberUser->name,
                'email' => $memberUser->email,
                'phone' => $memberUser->phone,
                'member_since' => now()->subMonths(8)->toDateString(),
                'is_verified' => true,
            ]
        );

        $barberProfiles = collect([
            ['name' => 'Marcus Johnson', 'email' => 'marcus@clipperos.test', 'phone' => '081100000101', 'rating' => 4.9],
            ['name' => 'Daniel Chen', 'email' => 'daniel@clipperos.test', 'phone' => '081100000102', 'rating' => 4.8],
            ['name' => 'Alex Rodriguez', 'email' => 'alex@clipperos.test', 'phone' => '081100000103', 'rating' => 4.9],
        ])->map(function (array $profile): Barber {
            $user = User::updateOrCreate(
                ['email' => $profile['email']],
                [
                    'name' => $profile['name'],
                    'phone' => $profile['phone'],
                    'password' => Hash::make('password'),
                    'role' => User::ROLE_BARBER,
                    'is_active' => true,
                    'email_verified_at' => now(),
                ]
            );

            return Barber::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'display_name' => $profile['name'],
                    'phone' => $profile['phone'],
                    'rating' => $profile['rating'],
                    'is_available' => true,
                    'bio' => "{$profile['name']} is one of our senior barbers.",
                ]
            );
        });

        $guestCustomers = collect([
            ['name' => 'Sarah Williams', 'email' => 'sarah@example.com', 'phone' => '081200000001'],
            ['name' => 'Mike Johnson', 'email' => 'mike@example.com', 'phone' => '081200000002'],
            ['name' => 'Emma Davis', 'email' => null, 'phone' => '081200000003'],
            ['name' => 'David Brown', 'email' => 'david@example.com', 'phone' => '081200000004'],
        ])->map(fn (array $customer) => Customer::updateOrCreate(
            ['phone' => $customer['phone']],
            [
                ...$customer,
                'member_since' => now()->subMonths(rand(1, 12))->toDateString(),
                'is_verified' => filled($customer['email']),
            ]
        ));

        $services = collect([
            ['name' => 'Signature Haircut', 'description' => 'Precision cut with consultation, wash, and style.', 'price' => 45, 'duration_minutes' => 45, 'category' => 'Haircut', 'sort_order' => 1],
            ['name' => 'Hot Towel Shave', 'description' => 'Traditional straight razor shave with hot towel treatment.', 'price' => 35, 'duration_minutes' => 30, 'category' => 'Shave', 'sort_order' => 2],
            ['name' => 'Beard Sculpting', 'description' => 'Precision trimming and shaping with finishing oil.', 'price' => 30, 'duration_minutes' => 30, 'category' => 'Beard', 'sort_order' => 3],
            ['name' => 'Haircut + Beard Combo', 'description' => 'Complete grooming package for regulars.', 'price' => 65, 'duration_minutes' => 60, 'category' => 'Combo', 'sort_order' => 4],
        ])->map(fn (array $service) => Service::updateOrCreate(
            ['name' => $service['name']],
            $service
        ));

        $products = collect([
            ['name' => 'Pomade - Classic Hold', 'sku' => 'PRD-001', 'category' => 'Hair Products', 'supplier' => 'Barber Supplies Co.', 'price' => 18, 'stock' => 3, 'min_stock' => 10, 'last_restocked_at' => now()->subWeeks(3), 'is_active' => true],
            ['name' => 'Shaving Cream', 'sku' => 'PRD-002', 'category' => 'Shaving Products', 'supplier' => 'Premium Grooming', 'price' => 22, 'stock' => 5, 'min_stock' => 15, 'last_restocked_at' => now()->subWeeks(4), 'is_active' => true],
            ['name' => 'Beard Oil', 'sku' => 'PRD-003', 'category' => 'Beard Products', 'supplier' => 'Beard Masters', 'price' => 15, 'stock' => 18, 'min_stock' => 10, 'last_restocked_at' => now()->subWeek(), 'is_active' => true],
        ])->map(fn (array $product) => Product::updateOrCreate(
            ['sku' => $product['sku']],
            $product
        ));

        $promotions = collect([
            ['code' => 'SAVE10', 'name' => '10% Off All Services', 'type' => Promotion::TYPE_PERCENTAGE, 'value' => 10, 'min_spend' => 0, 'max_discount' => null, 'usage_limit' => null, 'starts_at' => now()->subWeeks(2), 'ends_at' => now()->addWeeks(2), 'is_active' => true],
            ['code' => 'LOYAL10', 'name' => 'Loyalty Reward', 'type' => Promotion::TYPE_FIXED, 'value' => 10, 'min_spend' => 30, 'max_discount' => null, 'usage_limit' => null, 'starts_at' => now()->subMonths(2), 'ends_at' => null, 'is_active' => true],
            ['code' => 'WELCOME15', 'name' => 'New Customer Welcome', 'type' => Promotion::TYPE_PERCENTAGE, 'value' => 15, 'min_spend' => 0, 'max_discount' => 25, 'usage_limit' => 100, 'starts_at' => now()->subMonths(1), 'ends_at' => now()->addMonths(2), 'is_active' => true],
            ['code' => 'WEEKEND20', 'name' => 'Weekend Special', 'type' => Promotion::TYPE_FIXED, 'value' => 20, 'min_spend' => 50, 'max_discount' => null, 'usage_limit' => 50, 'starts_at' => now()->subWeek(), 'ends_at' => now()->addWeeks(4), 'is_active' => true],
            ['code' => 'SUMMER30', 'name' => 'Summer Blowout', 'type' => Promotion::TYPE_PERCENTAGE, 'value' => 30, 'min_spend' => 100, 'max_discount' => 50, 'usage_limit' => 25, 'starts_at' => now()->addMonth(), 'ends_at' => now()->addMonths(3), 'is_active' => false],
        ])->map(fn (array $promotion) => Promotion::updateOrCreate(
            ['code' => $promotion['code']],
            $promotion
        ));

        $completedBooking = Booking::create([
            'customer_id' => $memberCustomer->id,
            'barber_id' => $barberProfiles[0]->id,
            'service_id' => $services[0]->id,
            'schedule_at' => now()->subDays(1)->setTime(9, 0),
            'end_at' => now()->subDays(1)->setTime(9, 45),
            'status' => Booking::STATUS_COMPLETED,
            'price' => $services[0]->price,
            'source' => 'web',
        ]);

        Booking::create([
            'customer_id' => $guestCustomers[0]->id,
            'barber_id' => $barberProfiles[1]->id,
            'service_id' => $services[1]->id,
            'schedule_at' => now()->setTime(10, 30),
            'end_at' => now()->setTime(11, 0),
            'status' => Booking::STATUS_CONFIRMED,
            'price' => $services[1]->price,
            'source' => 'web',
        ]);

        Booking::create([
            'customer_id' => $guestCustomers[1]->id,
            'barber_id' => $barberProfiles[2]->id,
            'service_id' => $services[3]->id,
            'schedule_at' => now()->addDay()->setTime(14, 0),
            'end_at' => now()->addDay()->setTime(15, 0),
            'status' => Booking::STATUS_PENDING,
            'price' => $services[3]->price,
            'source' => 'guest',
        ]);

        $sale = Sale::create([
            'customer_id' => $memberCustomer->id,
            'barber_id' => $barberProfiles[0]->id,
            'booking_id' => $completedBooking->id,
            'promotion_id' => $promotions[0]->id,
            'cashier_id' => $admin->id,
            'subtotal' => 63,
            'discount' => 6.3,
            'tax' => 4.54,
            'total' => 61.24,
            'payment_method' => 'card',
            'status' => Sale::STATUS_PAID,
            'sold_at' => now()->subDay()->setTime(10, 0),
            'notes' => 'Sample seeded transaction.',
        ]);

        $featuredProduct = Product::query()->where('sku', 'PRD-003')->first();

        $saleItems = [
            [
                'item_type' => 'service',
                'service_id' => $services[0]->id,
                'product_id' => null,
                'name' => $services[0]->name,
                'quantity' => 1,
                'unit_price' => $services[0]->price,
                'line_total' => $services[0]->price,
            ],
        ];

        if ($featuredProduct) {
            $saleItems[] = [
                'item_type' => 'product',
                'service_id' => null,
                'product_id' => $featuredProduct->id,
                'name' => $featuredProduct->name,
                'quantity' => 1,
                'unit_price' => $featuredProduct->price,
                'line_total' => $featuredProduct->price,
            ];
        }

        $sale->items()->createMany($saleItems);

        if ($featuredProduct) {
            $featuredProduct->decrement('stock', 1);
        }
        $promotions[0]->increment('used_count');

        // Add more bookings for historical data
        foreach (range(1, 4) as $daysAgo) {
            Booking::create([
                'customer_id' => $guestCustomers[rand(0, 3)]->id,
                'barber_id' => $barberProfiles[rand(0, 2)]->id,
                'service_id' => $services[rand(0, 3)]->id,
                'schedule_at' => now()->subDays($daysAgo)->setTime(rand(9, 18), rand(0, 59)),
                'end_at' => now()->subDays($daysAgo)->setTime(rand(9, 18), rand(0, 59))->addMinutes(45),
                'status' => Booking::STATUS_COMPLETED,
                'price' => $services[rand(0, 3)]->price,
                'source' => 'web',
            ]);
        }

        // Add more sales for historical data
        collect(range(1, 10))->each(function (int $i) use ($admin, $barberProfiles, $services, $products, $promotions, $memberCustomer, $guestCustomers) {
            $daysAgo = rand(1, 30);
            $itemsCount = rand(1, 3);
            $subtotal = 0;

            $saleItems = [];
            for ($j = 0; $j < $itemsCount; $j++) {
                if (rand(0, 1)) {
                    $service = $services->random();
                    $price = $service->price;
                    $quantity = 1;
                    $saleItems[] = [
                        'item_type' => 'service',
                        'service_id' => $service->id,
                        'product_id' => null,
                        'name' => $service->name,
                        'quantity' => $quantity,
                        'unit_price' => $price,
                        'line_total' => $price * $quantity,
                    ];
                    $subtotal += $price * $quantity;
                } else {
                    $product = $products->random();
                    $price = $product->price;
                    $quantity = rand(1, 2);
                    $saleItems[] = [
                        'item_type' => 'product',
                        'service_id' => null,
                        'product_id' => $product->id,
                        'name' => $product->name,
                        'quantity' => $quantity,
                        'unit_price' => $price,
                        'line_total' => $price * $quantity,
                    ];
                    $subtotal += $price * $quantity;
                }
            }

            $promotion = rand(0, 10) > 6 ? $promotions->random() : null;
            $discount = $promotion ? $promotion->discountFor($subtotal) : 0;
            $tax = round(($subtotal - $discount) * 0.08, 2);
            $total = $subtotal - $discount + $tax;

            $sale = Sale::create([
                'customer_id' => rand(0, 1) ? $memberCustomer->id : $guestCustomers->random()->id,
                'barber_id' => $barberProfiles->random()->id,
                'booking_id' => null,
                'promotion_id' => $promotion?->id,
                'cashier_id' => $admin->id,
                'subtotal' => $subtotal,
                'discount' => round((float) $discount, 2),
                'tax' => $tax,
                'total' => round($total, 2),
                'payment_method' => collect(['cash', 'card', 'transfer', 'ewallet'])->random(),
                'status' => Sale::STATUS_PAID,
                'sold_at' => now()->subDays($daysAgo)->setTime(rand(9, 18), rand(0, 59)),
                'notes' => "Historical sale #{$i}",
            ]);

            $sale->items()->createMany($saleItems);

            if ($promotion) {
                $promotion->increment('used_count');
            }

            // Deduct product stock
            foreach ($saleItems as $item) {
                if ($item['item_type'] === 'product') {
                    Product::query()->whereKey($item['product_id'])->decrement('stock', $item['quantity']);
                }
            }
        });

        // Create future bookings for today and upcoming days
        collect(range(0, 5))->each(function (int $daysAhead) use ($barberProfiles, $services, $guestCustomers, $memberCustomer) {
            $bookingsPerDay = rand(2, 4);
            for ($i = 0; $i < $bookingsPerDay; $i++) {
                $service = $services->random();
                $minute = collect([0, 30])->random();
                $startAt = now()->addDays($daysAhead)->setTime(rand(9, 17), $minute);

                Booking::create([
                    'customer_id' => rand(0, 1) ? $memberCustomer->id : $guestCustomers->random()->id,
                    'barber_id' => $barberProfiles->random()->id,
                    'service_id' => $service->id,
                    'schedule_at' => $startAt,
                    'end_at' => $startAt->copy()->addMinutes($service->duration_minutes),
                    'status' => collect([Booking::STATUS_PENDING, Booking::STATUS_CONFIRMED])->random(),
                    'price' => $service->price,
                    'source' => collect(['web', 'guest'])->random(),
                ]);
            }
        });

        // Refresh all metrics
        Customer::all()->each->refreshMetrics();
        Barber::all()->each->refreshMetrics();
    }
}
