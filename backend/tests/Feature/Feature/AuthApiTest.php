<?php

namespace Tests\Feature\Feature;

use App\Models\Customer;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_register_via_api(): void
    {
        $response = $this->postJson('/api/register', [
            'name' => 'Test Customer',
            'email' => 'customer@example.com',
            'phone' => '081300000001',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.email', 'customer@example.com')
            ->assertJsonStructure(['token', 'token_type', 'data']);

        $this->assertDatabaseHas('users', [
            'email' => 'customer@example.com',
            'role' => User::ROLE_CUSTOMER,
        ]);

        $this->assertDatabaseHas('customers', [
            'email' => 'customer@example.com',
        ]);
    }

    public function test_user_registration_creates_customer_profile(): void
    {
        $response = $this->postJson('/api/register', [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'phone' => '081300000002',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ]);

        $response->assertCreated();

        $user = User::where('email', 'john@example.com')->first();
        $this->assertNotNull($user->customer);
        $this->assertEquals($user->id, $user->customer->user_id);
    }

    public function test_registration_fails_with_duplicate_email(): void
    {
        User::factory()->create(['email' => 'taken@example.com']);

        $response = $this->postJson('/api/register', [
            'name' => 'Another User',
            'email' => 'taken@example.com',
            'phone' => '081300000003',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ]);

        $response->assertUnprocessable();
    }

    public function test_registration_fails_with_duplicate_phone(): void
    {
        User::factory()->create(['phone' => '081300000004']);

        $response = $this->postJson('/api/register', [
            'name' => 'Another User',
            'email' => 'new@example.com',
            'phone' => '081300000004',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ]);

        $response->assertUnprocessable();
    }

    public function test_registration_fails_with_mismatched_passwords(): void
    {
        $response = $this->postJson('/api/register', [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'phone' => '081300000005',
            'password' => 'Password123!',
            'password_confirmation' => 'DifferentPassword123!',
        ]);

        $response->assertUnprocessable();
    }

    public function test_registration_fails_with_weak_password(): void
    {
        $response = $this->postJson('/api/register', [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'phone' => '081300000006',
            'password' => 'weak',
            'password_confirmation' => 'weak',
        ]);

        $response->assertUnprocessable();
    }

    public function test_user_can_login_via_api(): void
    {
        $user = User::factory()->create([
            'email' => 'login@example.com',
            'password' => 'Password123!',
        ]);

        $response = $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'Password123!',
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('data.email', 'login@example.com')
            ->assertJsonStructure(['token', 'token_type', 'data']);
    }

    public function test_login_fails_with_incorrect_password(): void
    {
        User::factory()->create([
            'email' => 'user@example.com',
            'password' => 'Password123!',
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'user@example.com',
            'password' => 'WrongPassword123!',
        ]);

        $response->assertUnprocessable();
    }

    public function test_login_fails_with_nonexistent_email(): void
    {
        $response = $this->postJson('/api/login', [
            'email' => 'nonexistent@example.com',
            'password' => 'Password123!',
        ]);

        $response->assertUnprocessable();
    }

    public function test_login_fails_with_inactive_user(): void
    {
        User::factory()->create([
            'email' => 'inactive@example.com',
            'password' => 'Password123!',
            'is_active' => false,
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'inactive@example.com',
            'password' => 'Password123!',
        ]);

        $response->assertUnprocessable();
    }

    public function test_authenticated_user_can_view_profile(): void
    {
        $user = User::factory()->create(['email' => 'profile@example.com']);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/me');

        $response
            ->assertOk()
            ->assertJsonPath('data.email', 'profile@example.com');
    }

    public function test_member_can_update_profile_and_reverify_email_when_email_changes(): void
    {
        $user = User::factory()->create([
            'email' => 'member@example.com',
            'phone' => '081300000020',
            'email_verified_at' => now(),
        ]);

        Customer::factory()->create([
            'user_id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'is_verified' => true,
        ]);

        Sanctum::actingAs($user);

        $response = $this->patchJson('/api/me', [
            'name' => 'Updated Member',
            'email' => 'updated-member@example.com',
            'phone' => '081300000021',
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('data.name', 'Updated Member')
            ->assertJsonPath('data.email', 'updated-member@example.com')
            ->assertJsonPath('data.phone', '081300000021')
            ->assertJsonPath('data.email_verified_at', null)
            ->assertJsonPath('data.customer.email', 'updated-member@example.com');

        $this->assertDatabaseHas('users', [
            'email' => 'updated-member@example.com',
            'name' => 'Updated Member',
            'phone' => '081300000021',
        ]);

        $this->assertDatabaseHas('customers', [
            'email' => 'updated-member@example.com',
            'name' => 'Updated Member',
            'phone' => '081300000021',
            'is_verified' => false,
        ]);
    }

    public function test_unauthenticated_user_cannot_view_profile(): void
    {
        $response = $this->getJson('/api/me');

        $response->assertUnauthorized();
    }

    public function test_user_can_logout(): void
    {
        $user = User::factory()->create();

        Sanctum::actingAs($user);

        $response = $this->postJson('/api/logout');

        $response
            ->assertOk()
            ->assertJsonPath('message', 'Logged out successfully.');
    }

    public function test_logout_invalidates_token(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('test')->plainTextToken;
        $accessToken = PersonalAccessToken::findToken($token);

        $this->assertNotNull($accessToken);

        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/logout')
            ->assertOk();

        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => $accessToken?->id,
        ]);
    }

    public function test_device_name_is_recorded_on_login(): void
    {
        $user = User::factory()->create([
            'email' => 'device@example.com',
            'password' => 'Password123!',
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'device@example.com',
            'password' => 'Password123!',
            'device_name' => 'iPhone 14',
        ]);

        $response->assertOk();

        $this->assertDatabaseHas('personal_access_tokens', [
            'name' => 'iPhone 14',
        ]);
    }

    public function test_multiple_tokens_per_user(): void
    {
        $user = User::factory()->create([
            'email' => 'multitoken@example.com',
            'password' => 'Password123!',
        ]);

        $token1 = $this->postJson('/api/login', [
            'email' => 'multitoken@example.com',
            'password' => 'Password123!',
            'device_name' => 'Web',
        ])->json('token');

        $token2 = $this->postJson('/api/login', [
            'email' => 'multitoken@example.com',
            'password' => 'Password123!',
            'device_name' => 'Mobile',
        ])->json('token');

        $this->assertNotEquals($token1, $token2);

        $this->withHeader('Authorization', "Bearer {$token1}")->getJson('/api/me')->assertOk();
        $this->withHeader('Authorization', "Bearer {$token2}")->getJson('/api/me')->assertOk();
    }
}
