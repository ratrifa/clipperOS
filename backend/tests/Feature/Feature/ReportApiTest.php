<?php

namespace Tests\Feature\Feature;

use App\Models\Barber;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Sale;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReportApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_view_report_overview(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/reports/overview');

        $response
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'metrics',
                    'monthly_revenue',
                    'barber_performance',
                    'service_breakdown',
                    'top_customers',
                ],
            ]);
    }

    public function test_report_shows_monthly_revenue(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sale::factory()->create([
            'status' => Sale::STATUS_PAID,
            'total' => 1000,
            'sold_at' => now()->startOfMonth(),
        ]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/reports/overview');

        $response
            ->assertOk()
            ->assertJsonPath('data.metrics.monthly_revenue', 1000);
    }

    public function test_report_shows_total_bookings_this_month(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $barber = Barber::factory()->create();
        $customer = Customer::factory()->create();
        $service = Service::factory()->create();

        Booking::factory(5)->create([
            'barber_id' => $barber->id,
            'customer_id' => $customer->id,
            'service_id' => $service->id,
            'schedule_at' => now(),
        ]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/reports/overview');

        $response
            ->assertOk()
            ->assertJsonPath('data.metrics.total_bookings', 5);
    }

    public function test_report_shows_new_customers_this_month(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Customer::factory(3)->create(['created_at' => now()]);
        Customer::factory(2)->create(['created_at' => now()->subMonths(2)]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/reports/overview');

        $response
            ->assertOk()
            ->assertJsonPath('data.metrics.new_customers', 3);
    }

    public function test_report_shows_barber_performance(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $barber1 = Barber::factory()->create(['display_name' => 'Marcus']);
        $barber2 = Barber::factory()->create(['display_name' => 'Daniel']);
        $customer = Customer::factory()->create();
        $service = Service::factory()->create(['price' => 50]);

        Booking::factory(5)->create([
            'barber_id' => $barber1->id,
            'customer_id' => $customer->id,
            'service_id' => $service->id,
            'status' => Booking::STATUS_COMPLETED,
            'price' => 50,
        ]);

        Booking::factory(3)->create([
            'barber_id' => $barber2->id,
            'customer_id' => $customer->id,
            'service_id' => $service->id,
            'status' => Booking::STATUS_COMPLETED,
            'price' => 50,
        ]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/reports/overview');

        $response
            ->assertOk()
            ->assertJsonPath('data.barber_performance.0.barber', 'Marcus')
            ->assertJsonPath('data.barber_performance.0.bookings', 5);
    }

    public function test_report_shows_service_breakdown(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $barber = Barber::factory()->create();
        $customer = Customer::factory()->create();
        $service1 = Service::factory()->create(['category' => 'Haircut']);
        $service2 = Service::factory()->create(['category' => 'Beard']);

        Booking::factory(4)->create([
            'barber_id' => $barber->id,
            'customer_id' => $customer->id,
            'service_id' => $service1->id,
            'status' => Booking::STATUS_COMPLETED,
            'schedule_at' => now()->subDays(10),
        ]);

        Booking::factory(2)->create([
            'barber_id' => $barber->id,
            'customer_id' => $customer->id,
            'service_id' => $service2->id,
            'status' => Booking::STATUS_COMPLETED,
            'schedule_at' => now()->subDays(10),
        ]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/reports/overview');

        $response
            ->assertOk()
            ->assertJsonCount(2, 'data.service_breakdown');
    }

    public function test_report_shows_top_customers(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        $customer1 = Customer::factory()->create([
            'name' => 'John Doe',
            'total_visits' => 10,
            'total_spent' => 500,
        ]);
        $customer2 = Customer::factory()->create([
            'name' => 'Jane Smith',
            'total_visits' => 5,
            'total_spent' => 250,
        ]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/reports/overview');

        $response
            ->assertOk()
            ->assertJsonCount(2, 'data.top_customers');
    }

    public function test_revenue_change_percentage_calculated(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        // Create sales for previous month
        Sale::factory()->create([
            'status' => Sale::STATUS_PAID,
            'total' => 1000,
            'sold_at' => now()->subMonth(),
        ]);

        // Create sales for current month (double)
        Sale::factory()->create([
            'status' => Sale::STATUS_PAID,
            'total' => 2000,
            'sold_at' => now(),
        ]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/reports/overview');

        $response
            ->assertOk()
            ->assertJsonPath('data.metrics.revenue_change_percentage', 100);
    }

    public function test_average_transaction_calculated(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sale::factory()->create([
            'status' => Sale::STATUS_PAID,
            'total' => 100,
            'sold_at' => now(),
        ]);
        Sale::factory()->create([
            'status' => Sale::STATUS_PAID,
            'total' => 200,
            'sold_at' => now(),
        ]);
        Sale::factory()->create([
            'status' => Sale::STATUS_PAID,
            'total' => 300,
            'sold_at' => now(),
        ]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/reports/overview');

        $response
            ->assertOk()
            ->assertJsonPath('data.metrics.average_transaction', 200);
    }

    public function test_non_admin_cannot_view_report(): void
    {
        $customer = User::factory()->create(['role' => User::ROLE_CUSTOMER]);

        Sanctum::actingAs($customer);

        $response = $this->getJson('/api/reports/overview');

        $response->assertForbidden();
    }

    public function test_report_monthly_revenue_last_four_months(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sale::factory()->create([
            'status' => Sale::STATUS_PAID,
            'total' => 100,
            'sold_at' => now()->subMonths(3),
        ]);
        Sale::factory()->create([
            'status' => Sale::STATUS_PAID,
            'total' => 200,
            'sold_at' => now()->subMonths(2),
        ]);
        Sale::factory()->create([
            'status' => Sale::STATUS_PAID,
            'total' => 300,
            'sold_at' => now()->subMonth(),
        ]);
        Sale::factory()->create([
            'status' => Sale::STATUS_PAID,
            'total' => 400,
            'sold_at' => now(),
        ]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/reports/overview');

        $response
            ->assertOk()
            ->assertJsonCount(4, 'data.monthly_revenue');
    }
}
