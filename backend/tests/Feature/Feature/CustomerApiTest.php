<?php

namespace Tests\Feature\Feature;

use App\Models\Customer;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CustomerApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_list_customers(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Customer::factory(5)->create();

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/customers');

        $response
            ->assertOk()
            ->assertJsonCount(5, 'data');
    }

    public function test_admin_can_view_single_customer(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $customer = Customer::factory()->create();

        Sanctum::actingAs($admin);

        $response = $this->getJson("/api/customers/{$customer->id}");

        $response
            ->assertOk()
            ->assertJsonPath('data.id', $customer->id);
    }

    public function test_admin_can_create_customer_without_user(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/customers', [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'phone' => '081500000001',
            'is_verified' => true,
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.name', 'John Doe');

        $this->assertDatabaseHas('customers', [
            'email' => 'john@example.com',
        ]);
    }

    public function test_admin_can_create_customer_with_existing_user(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $user = User::factory()->create(['role' => User::ROLE_CUSTOMER]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/customers', [
            'user_id' => $user->id,
            'name' => 'Updated Name',
            'phone' => '081500000002',
        ]);

        $response->assertCreated();

        $user->refresh();
        $this->assertEquals('Updated Name', $user->name);
    }

    public function test_admin_can_update_customer(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $customer = Customer::factory()->create([
            'name' => 'Old Name',
            'is_verified' => false,
        ]);

        Sanctum::actingAs($admin);

        $response = $this->patchJson("/api/customers/{$customer->id}", [
            'name' => 'New Name',
            'is_verified' => true,
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('data.name', 'New Name')
            ->assertJsonPath('data.is_verified', true);
    }

    public function test_admin_can_delete_customer(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $customer = Customer::factory()->create();

        Sanctum::actingAs($admin);

        $response = $this->deleteJson("/api/customers/{$customer->id}");

        $response->assertNoContent();
        $this->assertDatabaseMissing('customers', ['id' => $customer->id]);
    }

    public function test_customers_can_be_searched_by_name(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Customer::factory()->create(['name' => 'John Smith']);
        Customer::factory()->create(['name' => 'Jane Doe']);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/customers?search=John');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_customers_can_be_searched_by_email(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Customer::factory()->create(['email' => 'john@example.com']);
        Customer::factory()->create(['email' => 'jane@example.com']);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/customers?search=john');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_customers_can_be_searched_by_phone(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Customer::factory()->create(['phone' => '081500000001']);
        Customer::factory()->create(['phone' => '081500000002']);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/customers?search=081500000001');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_customers_can_be_filtered_by_verified_status(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Customer::factory()->create(['is_verified' => true]);
        Customer::factory()->create(['is_verified' => false]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/customers?verified=true');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_customer_gets_unique_code_on_create(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sanctum::actingAs($admin);

        $this->postJson('/api/customers', [
            'name' => 'Test Customer',
            'phone' => '081500000010',
        ]);

        $this->assertDatabaseHas('customers', [
            'name' => 'Test Customer',
        ]);

        $customer = Customer::where('phone', '081500000010')->first();
        $this->assertStringStartsWith('CUS', $customer->code);
    }

    public function test_unique_phone_constraint(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Customer::factory()->create(['phone' => '081500000999']);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/customers', [
            'name' => 'Duplicate Phone',
            'phone' => '081500000999',
        ]);

        $response->assertUnprocessable();
    }

    public function test_non_admin_cannot_create_customer(): void
    {
        $customer = User::factory()->create(['role' => User::ROLE_CUSTOMER]);

        Sanctum::actingAs($customer);

        $response = $this->postJson('/api/customers', [
            'name' => 'Unauthorized',
            'phone' => '081500000888',
        ]);

        $response->assertForbidden();
    }

    public function test_customer_update_syncs_with_user(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $user = User::factory()->create([
            'role' => User::ROLE_CUSTOMER,
            'name' => 'Old Name',
        ]);
        $customer = Customer::factory()->create([
            'user_id' => $user->id,
            'name' => 'Old Name',
        ]);

        Sanctum::actingAs($admin);

        $this->patchJson("/api/customers/{$customer->id}", [
            'name' => 'Updated Name',
        ]);

        $user->refresh();
        $this->assertEquals('Updated Name', $user->name);
    }
}
