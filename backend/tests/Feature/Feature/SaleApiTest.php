<?php

namespace Tests\Feature\Feature;

use App\Models\Barber;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Promotion;
use App\Models\Sale;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SaleApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_sale_with_service(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $customer = Customer::factory()->create();
        $barber = Barber::factory()->create();
        $service = Service::factory()->create(['price' => 45]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/sales', [
            'customer_id' => $customer->id,
            'barber_id' => $barber->id,
            'payment_method' => 'card',
            'items' => [
                [
                    'type' => 'service',
                    'service_id' => $service->id,
                    'quantity' => 1,
                ],
            ],
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.payment_method', 'card')
            ->assertJsonPath('data.subtotal', 45);

        $this->assertDatabaseHas('sales', [
            'customer_id' => $customer->id,
            'payment_method' => 'card',
        ]);
    }

    public function test_admin_can_create_sale_with_product(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $customer = Customer::factory()->create();
        $product = Product::factory()->create(['price' => 25, 'stock' => 50]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/sales', [
            'customer_id' => $customer->id,
            'payment_method' => 'cash',
            'items' => [
                [
                    'type' => 'product',
                    'product_id' => $product->id,
                    'quantity' => 2,
                ],
            ],
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.subtotal', 50);

        $product->refresh();
        $this->assertEquals(48, $product->stock);
    }

    public function test_admin_can_create_sale_with_promotion(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $customer = Customer::factory()->create();
        $service = Service::factory()->create(['price' => 100]);
        $promotion = Promotion::factory()->create([
            'code' => 'SAVE10',
            'type' => Promotion::TYPE_PERCENTAGE,
            'value' => 10,
            'is_active' => true,
            'starts_at' => now()->subDay(),
            'ends_at' => now()->addDay(),
        ]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/sales', [
            'customer_id' => $customer->id,
            'payment_method' => 'card',
            'promotion_code' => 'SAVE10',
            'items' => [
                [
                    'type' => 'service',
                    'service_id' => $service->id,
                    'quantity' => 1,
                ],
            ],
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.discount', 10);

        $promotion->refresh();
        $this->assertEquals(1, $promotion->used_count);
    }

    public function test_member_can_only_use_same_promotion_once(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $memberUser = User::factory()->create(['role' => User::ROLE_CUSTOMER]);
        $memberCustomer = Customer::factory()->create(['user_id' => $memberUser->id]);
        $service = Service::factory()->create(['price' => 100]);
        $promotion = Promotion::factory()->create([
            'code' => 'MEMBER10',
            'type' => Promotion::TYPE_PERCENTAGE,
            'value' => 10,
            'is_active' => true,
            'starts_at' => now()->subDay(),
            'ends_at' => now()->addDay(),
        ]);

        Sanctum::actingAs($admin);

        $firstSale = $this->postJson('/api/sales', [
            'customer_id' => $memberCustomer->id,
            'payment_method' => 'card',
            'promotion_code' => 'MEMBER10',
            'items' => [
                [
                    'type' => 'service',
                    'service_id' => $service->id,
                    'quantity' => 1,
                ],
            ],
        ]);

        $firstSale->assertCreated();

        $secondSale = $this->postJson('/api/sales', [
            'customer_id' => $memberCustomer->id,
            'payment_method' => 'card',
            'promotion_code' => 'MEMBER10',
            'items' => [
                [
                    'type' => 'service',
                    'service_id' => $service->id,
                    'quantity' => 1,
                ],
            ],
        ]);

        $secondSale
            ->assertUnprocessable()
            ->assertJsonPath('errors.promotion_code.0', 'This promotion has already been used by this member.');
    }

    public function test_admin_can_view_sale(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $sale = Sale::factory()->create();

        Sanctum::actingAs($admin);

        $response = $this->getJson("/api/sales/{$sale->id}");

        $response
            ->assertOk()
            ->assertJsonPath('data.id', $sale->id);
    }

    public function test_admin_can_list_sales(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sale::factory(5)->create();

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/sales');

        $response
            ->assertOk()
            ->assertJsonCount(5, 'data');
    }

    public function test_admin_can_update_sale_status(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $sale = Sale::factory()->create(['status' => Sale::STATUS_PAID]);

        Sanctum::actingAs($admin);

        $response = $this->patchJson("/api/sales/{$sale->id}", [
            'status' => Sale::STATUS_REFUNDED,
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('data.status', Sale::STATUS_REFUNDED);
    }

    public function test_admin_can_delete_sale(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $sale = Sale::factory()->create();

        Sanctum::actingAs($admin);

        $response = $this->deleteJson("/api/sales/{$sale->id}");

        $response->assertNoContent();
        $this->assertDatabaseMissing('sales', ['id' => $sale->id]);
    }

    public function test_sale_with_multiple_items(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $service = Service::factory()->create(['price' => 45]);
        $product = Product::factory()->create(['price' => 20, 'stock' => 50]);
        $customer = Customer::factory()->create();

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/sales', [
            'customer_id' => $customer->id,
            'payment_method' => 'card',
            'items' => [
                [
                    'type' => 'service',
                    'service_id' => $service->id,
                    'quantity' => 1,
                ],
                [
                    'type' => 'product',
                    'product_id' => $product->id,
                    'quantity' => 2,
                ],
            ],
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.subtotal', 85);
    }

    public function test_sale_with_tax_calculation(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $service = Service::factory()->create(['price' => 100]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/sales', [
            'payment_method' => 'card',
            'tax_rate' => 0.10,
            'items' => [
                [
                    'type' => 'service',
                    'service_id' => $service->id,
                    'quantity' => 1,
                ],
            ],
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.tax', 10)
            ->assertJsonPath('data.total', 110);
    }

    public function test_insufficient_stock_prevents_sale(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $product = Product::factory()->create(['stock' => 2]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/sales', [
            'payment_method' => 'cash',
            'items' => [
                [
                    'type' => 'product',
                    'product_id' => $product->id,
                    'quantity' => 5,
                ],
            ],
        ]);

        $response->assertUnprocessable();
    }

    public function test_inactive_service_prevents_sale(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $service = Service::factory()->create(['is_active' => false]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/sales', [
            'payment_method' => 'cash',
            'items' => [
                [
                    'type' => 'service',
                    'service_id' => $service->id,
                    'quantity' => 1,
                ],
            ],
        ]);

        $response->assertUnprocessable();
    }

    public function test_customer_can_view_their_own_sales(): void
    {
        $customer = Customer::factory()->create();
        $customerUser = User::factory()->create([
            'role' => User::ROLE_CUSTOMER,
        ]);
        $customer->update(['user_id' => $customerUser->id]);

        $sale = Sale::factory()->create(['customer_id' => $customer->id]);
        Sale::factory()->create();

        Sanctum::actingAs($customerUser);

        $response = $this->getJson('/api/sales');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_barber_can_view_their_sales(): void
    {
        $barber = Barber::factory()->create();
        $barberUser = User::factory()->create([
            'role' => User::ROLE_BARBER,
        ]);
        $barber->update(['user_id' => $barberUser->id]);

        $sale = Sale::factory()->create(['barber_id' => $barber->id]);
        Sale::factory()->create();

        Sanctum::actingAs($barberUser);

        $response = $this->getJson('/api/sales');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_non_admin_cannot_create_sale(): void
    {
        $customer = User::factory()->create(['role' => User::ROLE_CUSTOMER]);

        Sanctum::actingAs($customer);

        $response = $this->postJson('/api/sales', [
            'payment_method' => 'cash',
            'items' => [],
        ]);

        $response->assertForbidden();
    }
}
