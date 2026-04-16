<?php

namespace Tests\Feature\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_list_products(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Product::factory(5)->create();

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/products');

        $response
            ->assertOk()
            ->assertJsonCount(5, 'data');
    }

    public function test_admin_can_view_single_product(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $product = Product::factory()->create();

        Sanctum::actingAs($admin);

        $response = $this->getJson("/api/products/{$product->id}");

        $response
            ->assertOk()
            ->assertJsonPath('data.id', $product->id)
            ->assertJsonPath('data.name', $product->name);
    }

    public function test_admin_can_create_product(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/products', [
            'name' => 'Premium Pomade',
            'sku' => 'PRD-100',
            'category' => 'Hair Products',
            'supplier' => 'Barber Supplies Co.',
            'price' => 25.00,
            'stock' => 50,
            'min_stock' => 10,
            'is_active' => true,
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.name', 'Premium Pomade');

        $this->assertDatabaseHas('products', [
            'sku' => 'PRD-100',
            'stock' => 50,
        ]);
    }

    public function test_admin_can_update_product(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $product = Product::factory()->create([
            'name' => 'Pomade',
            'stock' => 20,
        ]);

        Sanctum::actingAs($admin);

        $response = $this->patchJson("/api/products/{$product->id}", [
            'name' => 'Premium Pomade',
            'stock' => 30,
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('data.name', 'Premium Pomade')
            ->assertJsonPath('data.stock', 30);
    }

    public function test_admin_can_delete_product(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $product = Product::factory()->create();

        Sanctum::actingAs($admin);

        $response = $this->deleteJson("/api/products/{$product->id}");

        $response->assertNoContent();
        $this->assertDatabaseMissing('products', ['id' => $product->id]);
    }

    public function test_products_can_be_searched_by_name(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Product::factory()->create(['name' => 'Pomade Classic', 'sku' => 'PRD-001']);
        Product::factory()->create(['name' => 'Beard Oil', 'sku' => 'PRD-002']);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/products?search=Pomade');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_products_can_be_searched_by_sku(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Product::factory()->create(['sku' => 'PRD-001']);
        Product::factory()->create(['sku' => 'PRD-002']);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/products?search=PRD-001');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_products_can_be_filtered_by_category(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Product::factory()->create(['category' => 'Hair Products']);
        Product::factory()->create(['category' => 'Beard Products']);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/products?category=Hair%20Products');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_low_stock_products_can_be_filtered(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Product::factory()->create(['stock' => 5, 'min_stock' => 10]);
        Product::factory()->create(['stock' => 20, 'min_stock' => 10]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/products?low_stock=true');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_non_admin_cannot_create_product(): void
    {
        $customer = User::factory()->create(['role' => User::ROLE_CUSTOMER]);

        Sanctum::actingAs($customer);

        $response = $this->postJson('/api/products', [
            'name' => 'Unauthorized Product',
            'sku' => 'UNAUTH-1',
            'category' => 'Test',
            'price' => 10,
            'stock' => 10,
            'min_stock' => 5,
        ]);

        $response->assertForbidden();
    }

    public function test_unique_sku_constraint(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Product::factory()->create(['sku' => 'UNIQUE-SKU']);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/products', [
            'name' => 'Duplicate Product',
            'sku' => 'UNIQUE-SKU',
            'category' => 'Test',
            'price' => 10,
            'stock' => 10,
            'min_stock' => 5,
        ]);

        $response->assertUnprocessable();
    }
}
