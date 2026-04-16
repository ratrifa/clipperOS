<?php

namespace Database\Factories;

use App\Models\Promotion;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Promotion>
 */
class PromotionFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $type = fake()->randomElement([Promotion::TYPE_PERCENTAGE, Promotion::TYPE_FIXED]);

        return [
            'code' => strtoupper(Str::random(6)),
            'name' => fake()->sentence(3),
            'type' => $type,
            'value' => $type === Promotion::TYPE_PERCENTAGE
                ? fake()->randomElement([5, 10, 15, 20])
                : fake()->randomElement([10, 15, 20]),
            'min_spend' => fake()->randomElement([0, 25, 50]),
            'max_discount' => $type === Promotion::TYPE_PERCENTAGE ? fake()->optional()->randomElement([25, 50]) : null,
            'usage_limit' => fake()->optional()->numberBetween(20, 200),
            'used_count' => 0,
            'starts_at' => now()->subDays(2),
            'ends_at' => now()->addDays(10),
            'is_active' => true,
        ];
    }
}
