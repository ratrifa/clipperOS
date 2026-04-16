<?php

namespace Tests\Feature\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_service(): void
    {
        $admin = User::factory()->create([
            'role' => User::ROLE_ADMIN,
        ]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/services', [
            'name' => 'Premium Trim',
            'description' => 'Detailed premium trim service.',
            'price' => 55,
            'duration_minutes' => 45,
            'category' => 'Haircut',
            'is_active' => true,
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.name', 'Premium Trim');
    }

    public function test_non_admin_cannot_create_service(): void
    {
        $customer = User::factory()->create([
            'role' => User::ROLE_CUSTOMER,
        ]);

        Sanctum::actingAs($customer);

        $response = $this->postJson('/api/services', [
            'name' => 'Unauthorized Service',
            'price' => 10,
            'duration_minutes' => 30,
            'category' => 'Haircut',
        ]);

        $response->assertForbidden();
    }
}
