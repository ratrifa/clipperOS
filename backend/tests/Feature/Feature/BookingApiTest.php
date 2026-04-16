<?php

namespace Tests\Feature\Feature;

use App\Models\Barber;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BookingApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_can_create_booking(): void
    {
        $barberUser = User::factory()->create([
            'role' => User::ROLE_BARBER,
        ]);
        $barber = Barber::factory()->withUser($barberUser)->create();
        $service = Service::factory()->create([
            'duration_minutes' => 45,
            'price' => 45,
        ]);

        $response = $this->postJson('/api/bookings', [
            'customer_name' => 'Guest Booker',
            'customer_email' => 'guest@example.com',
            'customer_phone' => '081300000010',
            'service_id' => $service->id,
            'barber_id' => $barber->id,
            'schedule_at' => now()->addDay()->setTime(9, 0)->toISOString(),
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.status', Booking::STATUS_CONFIRMED);

        $this->assertDatabaseHas('customers', [
            'phone' => '081300000010',
        ]);
    }

    public function test_customer_only_sees_their_own_bookings(): void
    {
        $customerUser = User::factory()->create([
            'role' => User::ROLE_CUSTOMER,
        ]);
        $customer = Customer::factory()->withUser($customerUser)->create();
        $otherCustomer = Customer::factory()->create();
        $barber = Barber::factory()->create();
        $service = Service::factory()->create();

        Booking::create([
            'customer_id' => $customer->id,
            'barber_id' => $barber->id,
            'service_id' => $service->id,
            'schedule_at' => now()->addDay(),
            'end_at' => now()->addDay()->addMinutes(45),
            'status' => Booking::STATUS_CONFIRMED,
            'price' => $service->price,
            'source' => 'web',
        ]);

        Booking::create([
            'customer_id' => $otherCustomer->id,
            'barber_id' => $barber->id,
            'service_id' => $service->id,
            'schedule_at' => now()->addDays(2),
            'end_at' => now()->addDays(2)->addMinutes(45),
            'status' => Booking::STATUS_CONFIRMED,
            'price' => $service->price,
            'source' => 'web',
        ]);

        Sanctum::actingAs($customerUser);

        $response = $this->getJson('/api/bookings');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }
}
