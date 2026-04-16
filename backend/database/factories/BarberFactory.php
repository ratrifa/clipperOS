<?php

namespace Database\Factories;

use App\Models\Barber;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Barber>
 */
class BarberFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => null,
            'display_name' => fake()->name(),
            'phone' => fake()->numerify('08##########'),
            'rating' => fake()->randomFloat(2, 4.5, 5.0),
            'total_bookings' => fake()->numberBetween(0, 200),
            'is_available' => true,
            'bio' => fake()->optional()->sentence(10),
        ];
    }

    public function withUser(?User $user = null): static
    {
        return $this->state(function () use ($user): array {
            $user ??= User::factory()->create([
                'role' => User::ROLE_BARBER,
            ]);

            return [
                'user_id' => $user->id,
                'display_name' => $user->name,
                'phone' => $user->phone,
            ];
        });
    }
}
