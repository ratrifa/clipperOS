<?php

namespace Database\Factories;

use App\Models\Barber;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Service;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Booking>
 */
class BookingFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $service = Service::factory()->create();
        $scheduleAt = fake()->dateTimeBetween('now', '+10 days');

        return [
            'customer_id' => Customer::factory(),
            'barber_id' => Barber::factory(),
            'service_id' => $service->id,
            'schedule_at' => $scheduleAt,
            'end_at' => (clone $scheduleAt)->modify("+{$service->duration_minutes} minutes"),
            'status' => fake()->randomElement([
                Booking::STATUS_PENDING,
                Booking::STATUS_CONFIRMED,
                Booking::STATUS_COMPLETED,
            ]),
            'price' => $service->price,
            'source' => fake()->randomElement(['web', 'guest', 'admin']),
            'notes' => fake()->optional()->sentence(),
        ];
    }
}
