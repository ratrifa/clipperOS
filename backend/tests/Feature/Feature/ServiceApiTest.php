<?php

namespace Tests\Feature\Feature;

use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ServiceApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_can_list_active_services(): void
    {
        Service::factory()->create([
            'name' => 'Signature Haircut',
            'is_active' => true,
            'price' => 45,
        ]);

        Service::factory()->create([
            'name' => 'Inactive Service',
            'is_active' => false,
        ]);

        $response = $this->getJson('/api/services');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Signature Haircut');
    }

    public function test_admin_can_see_all_services_including_inactive(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Service::factory(2)->create(['is_active' => true]);
        Service::factory(1)->create(['is_active' => false]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/services');

        $response
            ->assertOk()
            ->assertJsonCount(3, 'data');
    }

    public function test_guest_can_view_single_active_service(): void
    {
        $service = Service::factory()->create(['is_active' => true]);

        $response = $this->getJson("/api/services/{$service->id}");

        $response
            ->assertOk()
            ->assertJsonPath('data.name', $service->name)
            ->assertJsonPath('data.price', (float) $service->price);
    }

    public function test_guest_cannot_view_inactive_service(): void
    {
        $service = Service::factory()->create(['is_active' => false]);

        $response = $this->getJson("/api/services/{$service->id}");

        $response->assertNotFound();
    }

    public function test_admin_can_create_service(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/services', [
            'name' => 'New Service',
            'description' => 'A new service',
            'price' => 50,
            'duration_minutes' => 60,
            'category' => 'Premium',
            'sort_order' => 1,
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.name', 'New Service');

        $this->assertDatabaseHas('services', [
            'name' => 'New Service',
            'price' => 50.00,
        ]);
    }

    public function test_admin_can_update_service(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $service = Service::factory()->create(['price' => 45]);

        Sanctum::actingAs($admin);

        $response = $this->patchJson("/api/services/{$service->id}", [
            'price' => 55,
            'is_active' => false,
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('data.price', 55)
            ->assertJsonPath('data.is_active', false);
    }

    public function test_admin_can_delete_service(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $service = Service::factory()->create();

        Sanctum::actingAs($admin);

        $response = $this->deleteJson("/api/services/{$service->id}");

        $response->assertNoContent();
        $this->assertDatabaseMissing('services', ['id' => $service->id]);
    }

    public function test_non_admin_cannot_create_service(): void
    {
        $customer = User::factory()->create(['role' => User::ROLE_CUSTOMER]);

        Sanctum::actingAs($customer);

        $response = $this->postJson('/api/services', [
            'name' => 'Unauthorized Service',
            'price' => 50,
            'duration_minutes' => 60,
            'category' => 'Test',
        ]);

        $response->assertForbidden();
    }

    public function test_service_can_be_searched_by_name(): void
    {
        Service::factory()->create(['name' => 'Signature Haircut', 'is_active' => true]);
        Service::factory()->create(['name' => 'Hot Towel Shave', 'is_active' => true]);

        $response = $this->getJson('/api/services?search=Signature');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Signature Haircut');
    }

    public function test_service_can_be_filtered_by_category(): void
    {
        Service::factory()->create([
            'name' => 'Haircut',
            'category' => 'Haircuts',
            'is_active' => true,
        ]);
        Service::factory()->create([
            'name' => 'Beard Sculpting',
            'category' => 'Beard',
            'is_active' => true,
        ]);

        $response = $this->getJson('/api/services?category=Haircuts');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Haircut');
    }
}
