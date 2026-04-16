<?php

namespace Tests\Feature\Feature;

use App\Models\Barber;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Promotion;
use App\Models\Product;
use App\Models\Sale;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_view_dashboard(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Service::factory(5)->create();
        Product::factory(3)->create();
        Customer::factory(10)->create();

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/dashboard');

        $response
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'metrics',
                    'weekly_revenue',
                    'popular_services',
                    'todays_schedule',
                    'low_stock_items',
                ],
            ]);

        $response
            ->assertJsonPath('data.metrics.todays_bookings', 0)
            ->assertJsonPath('data.metrics.total_customers', 10);
    }

    public function test_admin_dashboard_shows_todays_revenue(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sale::factory()->create([
            'status' => Sale::STATUS_PAID,
            'total' => 100,
            'sold_at' => now(),
        ]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/dashboard');

        $response
            ->assertOk()
            ->assertJsonPath('data.metrics.todays_revenue', 100);
    }

    public function test_admin_dashboard_shows_low_stock_products(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Product::factory()->create(['stock' => 5, 'min_stock' => 10]);
        Product::factory()->create(['stock' => 20, 'min_stock' => 10]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/dashboard');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data.low_stock_items');
    }

    public function test_customer_can_view_member_dashboard(): void
    {
        $user = User::factory()->create(['role' => User::ROLE_CUSTOMER]);
        $customer = Customer::factory()->create(['user_id' => $user->id]);

        $service = Service::factory()->create();
        $barber = Barber::factory()->create();

        Booking::factory()->create([
            'customer_id' => $customer->id,
            'barber_id' => $barber->id,
            'service_id' => $service->id,
            'schedule_at' => now()->addDay(),
            'status' => Booking::STATUS_CONFIRMED,
        ]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/member/dashboard');

        $response
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'profile',
                    'upcoming_bookings',
                    'recent_sales',
                ],
            ]);
    }

    public function test_customer_member_dashboard_shows_upcoming_bookings(): void
    {
        $user = User::factory()->create(['role' => User::ROLE_CUSTOMER]);
        $customer = Customer::factory()->create(['user_id' => $user->id]);

        $service = Service::factory()->create();
        $barber = Barber::factory()->create();

        Booking::factory(3)->create([
            'customer_id' => $customer->id,
            'barber_id' => $barber->id,
            'service_id' => $service->id,
            'schedule_at' => now()->addDay(),
            'status' => Booking::STATUS_CONFIRMED,
        ]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/member/dashboard');

        $response
            ->assertOk()
            ->assertJsonCount(3, 'data.upcoming_bookings');
    }

    public function test_customer_member_dashboard_only_shows_eligible_promotions(): void
    {
        $user = User::factory()->create(['role' => User::ROLE_CUSTOMER]);
        $customer = Customer::factory()->create(['user_id' => $user->id]);

        $usedPromotion = Promotion::factory()->create([
            'code' => 'USED10',
            'is_active' => true,
            'starts_at' => now()->subDay(),
            'ends_at' => now()->addDay(),
        ]);

        $availablePromotion = Promotion::factory()->create([
            'code' => 'NEW10',
            'is_active' => true,
            'starts_at' => now(),
            'ends_at' => now()->addDays(2),
        ]);

        Promotion::factory()->create([
            'code' => 'INACTIVE10',
            'is_active' => false,
            'starts_at' => now()->subDay(),
            'ends_at' => now()->addDay(),
        ]);

        Sale::factory()->create([
            'customer_id' => $customer->id,
            'promotion_id' => $usedPromotion->id,
            'status' => Sale::STATUS_PAID,
            'sold_at' => now(),
        ]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/member/dashboard');

        $response->assertOk();

        $availablePromotionCodes = collect($response->json('data.available_promotions'))
            ->pluck('code')
            ->all();

        $this->assertContains($availablePromotion->code, $availablePromotionCodes);
        $this->assertNotContains($usedPromotion->code, $availablePromotionCodes);
        $this->assertNotContains('INACTIVE10', $availablePromotionCodes);
    }

    public function test_barber_can_view_barber_dashboard(): void
    {
        $user = User::factory()->create(['role' => User::ROLE_BARBER]);
        $barber = Barber::factory()->create(['user_id' => $user->id]);

        $service = Service::factory()->create();
        $customer = Customer::factory()->create();

        Booking::factory()->create([
            'barber_id' => $barber->id,
            'customer_id' => $customer->id,
            'service_id' => $service->id,
            'schedule_at' => now(),
            'status' => Booking::STATUS_CONFIRMED,
        ]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/barber/dashboard');

        $response
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'barber',
                    'metrics',
                    'todays_bookings',
                    'this_week_schedule',
                ],
            ]);
    }

    public function test_barber_dashboard_shows_todays_bookings(): void
    {
        $user = User::factory()->create(['role' => User::ROLE_BARBER]);
        $barber = Barber::factory()->create(['user_id' => $user->id]);

        $service = Service::factory()->create();
        $customer = Customer::factory()->create();

        Booking::factory(2)->create([
            'barber_id' => $barber->id,
            'customer_id' => $customer->id,
            'service_id' => $service->id,
            'schedule_at' => now(),
            'status' => Booking::STATUS_CONFIRMED,
        ]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/barber/dashboard');

        $response
            ->assertOk()
            ->assertJsonCount(2, 'data.todays_bookings');
    }

    public function test_non_authenticated_user_cannot_view_dashboard(): void
    {
        $response = $this->getJson('/api/dashboard');

        $response->assertUnauthorized();
    }

    public function test_customer_cannot_view_admin_dashboard(): void
    {
        $customer = User::factory()->create(['role' => User::ROLE_CUSTOMER]);

        Sanctum::actingAs($customer);

        $response = $this->getJson('/api/dashboard');

        $response->assertForbidden();
    }

    public function test_barber_cannot_view_admin_dashboard(): void
    {
        $barber = User::factory()->create(['role' => User::ROLE_BARBER]);

        Sanctum::actingAs($barber);

        $response = $this->getJson('/api/dashboard');

        $response->assertForbidden();
    }

    public function test_admin_dashboard_popular_services_limited_to_four(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        $services = Service::factory(6)->create();
        $barber = Barber::factory()->create();
        $customer = Customer::factory()->create();

        $services->each(function ($service) use ($barber, $customer) {
            Booking::factory(3)->create([
                'service_id' => $service->id,
                'barber_id' => $barber->id,
                'customer_id' => $customer->id,
                'status' => Booking::STATUS_COMPLETED,
            ]);
        });

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/dashboard');

        $response
            ->assertOk()
            ->assertJsonCount(4, 'data.popular_services');
    }
}
