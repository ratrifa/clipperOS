<?php

namespace Database\Factories;

use App\Models\Customer;
use App\Models\Sale;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Sale>
 */
class SaleFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $subtotal = fake()->randomFloat(2, 20, 150);
        $discount = fake()->randomFloat(2, 0, 10);
        $tax = round(($subtotal - $discount) * 0.08, 2);

        return [
            'customer_id' => Customer::factory(),
            'cashier_id' => User::factory()->create([
                'role' => User::ROLE_ADMIN,
            ])->id,
            'subtotal' => $subtotal,
            'discount' => $discount,
            'tax' => $tax,
            'total' => $subtotal - $discount + $tax,
            'payment_method' => fake()->randomElement(['cash', 'card']),
            'status' => Sale::STATUS_PAID,
            'sold_at' => fake()->dateTimeBetween('-30 days', 'now'),
            'notes' => fake()->optional()->sentence(),
        ];
    }
}
