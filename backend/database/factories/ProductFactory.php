<?php

namespace Database\Factories;

use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Product>
 */
class ProductFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->unique()->words(3, true);

        return [
            'name' => Str::title($name),
            'sku' => strtoupper(Str::random(8)),
            'category' => fake()->randomElement(['Hair Products', 'Shaving Products', 'Beard Products']),
            'supplier' => fake()->company(),
            'price' => fake()->randomFloat(2, 10, 50),
            'stock' => fake()->numberBetween(1, 30),
            'min_stock' => fake()->numberBetween(5, 15),
            'last_restocked_at' => fake()->dateTimeBetween('-30 days', 'now'),
            'is_active' => true,
        ];
    }
}
