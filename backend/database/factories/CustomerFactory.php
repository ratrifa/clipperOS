<?php

namespace Database\Factories;

use App\Models\Customer;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Customer>
 */
class CustomerFactory extends Factory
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
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'phone' => fake()->unique()->numerify('08##########'),
            'total_visits' => fake()->numberBetween(0, 15),
            'total_spent' => fake()->randomFloat(2, 0, 1500),
            'loyalty_points' => fake()->numberBetween(0, 1500),
            'member_since' => fake()->date(),
            'is_verified' => true,
            'notes' => fake()->optional()->sentence(),
        ];
    }

    public function withUser(?User $user = null): static
    {
        return $this->state(function () use ($user): array {
            $user ??= User::factory()->create();

            return [
                'user_id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'is_verified' => $user->hasVerifiedEmail(),
            ];
        });
    }
}
