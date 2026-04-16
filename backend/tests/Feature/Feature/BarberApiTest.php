<?php

namespace Tests\Feature\Feature;

use App\Models\Barber;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BarberApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_can_list_available_barbers(): void
    {
        $availableBarber = Barber::factory()->create(['is_available' => true]);
        $unavailableBarber = Barber::factory()->create(['is_available' => false]);

        $response = $this->getJson('/api/barbers');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $availableBarber->id);
    }

    public function test_admin_can_view_all_barbers_including_unavailable(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Barber::factory(2)->create(['is_available' => true]);
        Barber::factory(1)->create(['is_available' => false]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/barbers');

        $response
            ->assertOk()
            ->assertJsonCount(3, 'data');
    }

    public function test_guest_can_view_available_barber(): void
    {
        $barber = Barber::factory()->create(['is_available' => true]);

        $response = $this->getJson("/api/barbers/{$barber->id}");

        $response
            ->assertOk()
            ->assertJsonPath('data.id', $barber->id);
    }

    public function test_guest_cannot_view_unavailable_barber(): void
    {
        $barber = Barber::factory()->create(['is_available' => false]);

        $response = $this->getJson("/api/barbers/{$barber->id}");

        $response->assertNotFound();
    }

    public function test_admin_can_create_barber_without_user(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/barbers', [
            'display_name' => 'Marcus Johnson',
            'phone' => '081100000101',
            'rating' => 4.9,
            'is_available' => true,
            'bio' => 'Senior barber with 10 years experience',
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.display_name', 'Marcus Johnson');

        $this->assertDatabaseHas('barbers', [
            'display_name' => 'Marcus Johnson',
        ]);
    }

    public function test_admin_can_update_barber(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $barber = Barber::factory()->create(['display_name' => 'Old Name']);

        Sanctum::actingAs($admin);

        $response = $this->patchJson("/api/barbers/{$barber->id}", [
            'display_name' => 'New Name',
            'rating' => 5.0,
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('data.display_name', 'New Name')
            ->assertJsonPath('data.rating', 5);
    }

    public function test_admin_can_delete_barber(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $barber = Barber::factory()->create();

        Sanctum::actingAs($admin);

        $response = $this->deleteJson("/api/barbers/{$barber->id}");

        $response->assertNoContent();
        $this->assertDatabaseMissing('barbers', ['id' => $barber->id]);
    }

    public function test_barber_can_be_searched_by_name(): void
    {
        Barber::factory()->create([
            'display_name' => 'Marcus Johnson',
            'is_available' => true,
        ]);
        Barber::factory()->create([
            'display_name' => 'Daniel Chen',
            'is_available' => true,
        ]);

        $response = $this->getJson('/api/barbers?search=Marcus');

        $response
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_barber_update_syncs_with_user(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $barberUser = User::factory()->create([
            'role' => User::ROLE_BARBER,
            'name' => 'Old Name',
        ]);
        $barber = Barber::factory()->create([
            'user_id' => $barberUser->id,
            'display_name' => 'Old Name',
        ]);

        Sanctum::actingAs($admin);

        $this->patchJson("/api/barbers/{$barber->id}", [
            'display_name' => 'Updated Name',
        ]);

        $barberUser->refresh();
        $this->assertEquals('Updated Name', $barberUser->name);
    }

    public function test_non_admin_cannot_create_barber(): void
    {
        $customer = User::factory()->create(['role' => User::ROLE_CUSTOMER]);

        Sanctum::actingAs($customer);

        $response = $this->postJson('/api/barbers', [
            'display_name' => 'Unauthorized Barber',
            'phone' => '081100000999',
        ]);

        $response->assertForbidden();
    }
}
