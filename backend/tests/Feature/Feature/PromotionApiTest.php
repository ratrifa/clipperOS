<?php

namespace Tests\Feature\Feature;

use App\Models\Customer;
use App\Models\Promotion;
use App\Models\Sale;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PromotionApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_can_list_active_promotions(): void
    {
        $activePromotion = Promotion::factory()->create([
            'is_active' => true,
            'starts_at' => now()->subDay(),
            'ends_at' => now()->addDay(),
        ]);

        $inactivePromotion = Promotion::factory()->create([
            'is_active' => false,
        ]);

        $response = $this->getJson('/api/promotions');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $activePromotion->id);
    }

    public function test_admin_can_view_all_promotions_including_inactive(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Promotion::factory(2)->create(['is_active' => true]);
        Promotion::factory(1)->create(['is_active' => false]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/promotions');

        $response
            ->assertOk()
            ->assertJsonCount(3, 'data');
    }

    public function test_guest_can_validate_promotion_code(): void
    {
        $promotion = Promotion::factory()->create([
            'code' => 'SAVE10',
            'type' => Promotion::TYPE_PERCENTAGE,
            'value' => 10,
            'is_active' => true,
            'starts_at' => now()->subDay(),
            'ends_at' => now()->addDay(),
        ]);

        $response = $this->getJson('/api/promotions/validate?code=SAVE10&subtotal=100');

        $response
            ->assertOk()
            ->assertJsonPath('discount', 10);
    }

    public function test_invalid_promotion_code_returns_error(): void
    {
        $response = $this->getJson('/api/promotions/validate?code=INVALID&subtotal=100');

        $response->assertUnprocessable();
    }

    public function test_validate_promotion_code_rejects_member_reuse(): void
    {
        $user = User::factory()->create(['role' => User::ROLE_CUSTOMER]);
        $customer = Customer::factory()->create(['user_id' => $user->id]);

        $promotion = Promotion::factory()->create([
            'code' => 'ONCEONLY',
            'type' => Promotion::TYPE_PERCENTAGE,
            'value' => 10,
            'is_active' => true,
            'starts_at' => now()->subDay(),
            'ends_at' => now()->addDay(),
        ]);

        Sale::factory()->create([
            'customer_id' => $customer->id,
            'promotion_id' => $promotion->id,
            'status' => Sale::STATUS_PAID,
        ]);

        $response = $this->getJson("/api/promotions/validate?code=ONCEONLY&subtotal=100&customer_id={$customer->id}");

        $response
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Promotion code has already been used by this member.');
    }

    public function test_admin_can_create_percentage_promotion(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/promotions', [
            'code' => 'SAVE20',
            'name' => '20% Off',
            'type' => Promotion::TYPE_PERCENTAGE,
            'value' => 20,
            'starts_at' => now()->toDateString(),
            'ends_at' => now()->addWeeks(2)->toDateString(),
            'is_active' => true,
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.code', 'SAVE20');

        $this->assertDatabaseHas('promotions', [
            'code' => 'SAVE20',
            'type' => Promotion::TYPE_PERCENTAGE,
        ]);
    }

    public function test_admin_can_create_fixed_amount_promotion(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/promotions', [
            'code' => 'SAVE10FIX',
            'name' => '$10 Off',
            'type' => Promotion::TYPE_FIXED,
            'value' => 10,
            'min_spend' => 50,
            'starts_at' => now()->toDateString(),
            'is_active' => true,
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.type', Promotion::TYPE_FIXED)
            ->assertJsonPath('data.value', 10);
    }

    public function test_admin_can_update_promotion(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $promotion = Promotion::factory()->create([
            'code' => 'OLD20',
            'value' => 20,
        ]);

        Sanctum::actingAs($admin);

        $response = $this->patchJson("/api/promotions/{$promotion->id}", [
            'value' => 25,
            'is_active' => false,
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('data.value', 25)
            ->assertJsonPath('data.is_active', false);
    }

    public function test_admin_can_delete_promotion(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $promotion = Promotion::factory()->create();

        Sanctum::actingAs($admin);

        $response = $this->deleteJson("/api/promotions/{$promotion->id}");

        $response->assertNoContent();
        $this->assertDatabaseMissing('promotions', ['id' => $promotion->id]);
    }

    public function test_promotion_code_is_uppercased_on_create(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sanctum::actingAs($admin);

        $this->postJson('/api/promotions', [
            'code' => 'save50',
            'name' => '50% Off',
            'type' => Promotion::TYPE_PERCENTAGE,
            'value' => 50,
            'starts_at' => now()->toDateString(),
            'is_active' => true,
        ]);

        $this->assertDatabaseHas('promotions', [
            'code' => 'SAVE50',
        ]);
    }

    public function test_promotion_with_usage_limit_enforced(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/promotions', [
            'code' => 'LIMITED',
            'name' => 'Limited Promotion',
            'type' => Promotion::TYPE_FIXED,
            'value' => 5,
            'usage_limit' => 10,
            'starts_at' => now()->toDateString(),
            'is_active' => true,
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.usage_limit', 10);
    }

    public function test_non_admin_cannot_create_promotion(): void
    {
        $customer = User::factory()->create(['role' => User::ROLE_CUSTOMER]);

        Sanctum::actingAs($customer);

        $response = $this->postJson('/api/promotions', [
            'code' => 'UNAUTH',
            'name' => 'Unauthorized Promo',
            'type' => Promotion::TYPE_PERCENTAGE,
            'value' => 10,
            'starts_at' => now()->toDateString(),
        ]);

        $response->assertForbidden();
    }

    public function test_unique_code_constraint(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Promotion::factory()->create(['code' => 'UNIQUE']);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/promotions', [
            'code' => 'UNIQUE',
            'name' => 'Duplicate Code',
            'type' => Promotion::TYPE_PERCENTAGE,
            'value' => 10,
            'starts_at' => now()->toDateString(),
        ]);

        $response->assertUnprocessable();
    }
}
