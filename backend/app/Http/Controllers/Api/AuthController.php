<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\BarberLeaveRequest;
use App\Models\Customer;
use App\Models\User;
use Illuminate\Validation\Rule;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['required', 'string', 'max:30', 'unique:users,phone', 'unique:customers,phone'],
            'password' => ['required', 'confirmed', Password::defaults()],
            'device_name' => ['nullable', 'string', 'max:255'],
        ]);

        $user = DB::transaction(function () use ($validated): User {
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $validated['phone'],
                'password' => $validated['password'],
                'role' => User::ROLE_CUSTOMER,
                'is_active' => true,
            ]);

            Customer::create([
                'user_id' => $user->id,
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $validated['phone'],
                'member_since' => now()->toDateString(),
                'is_verified' => false,
            ]);

            return $user->load(['customer', 'barber']);
        });

        $user->sendEmailVerificationNotification();

        $token = $user->createToken($validated['device_name'] ?? 'web')->plainTextToken;

        return response()->json([
            'message' => 'Registration successful.',
            'token' => $token,
            'token_type' => 'Bearer',
            'data' => new UserResource($user),
        ], JsonResponse::HTTP_CREATED);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:255'],
        ]);

        $user = User::with(['customer', 'barber'])->where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        $user = $this->syncBarberAvailabilityState($user);

        if (! $user->is_active) {
            throw ValidationException::withMessages([
                'email' => ['This account has been disabled.'],
            ]);
        }

        $token = $user->createToken($validated['device_name'] ?? 'web')->plainTextToken;

        return response()->json([
            'message' => 'Login successful.',
            'token' => $token,
            'token_type' => 'Bearer',
            'data' => new UserResource($user),
        ]);
    }

    public function me(Request $request): UserResource
    {
        $user = $this->syncBarberAvailabilityState(
            $request->user()->load(['customer', 'barber'])
        );

        return new UserResource($user);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user()->load('customer');

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['required', 'string', 'max:30', Rule::unique('users', 'phone')->ignore($user->id), Rule::unique('customers', 'phone')->ignore($user->customer?->id)],
        ]);

        $emailChanged = $validated['email'] !== $user->email;

        $updatedUser = DB::transaction(function () use ($user, $validated, $emailChanged): User {
            $user->update([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $validated['phone'],
            ]);

            if ($emailChanged) {
                $user->forceFill(['email_verified_at' => null])->save();
            }

            if ($user->customer) {
                $user->customer->update([
                    'name' => $validated['name'],
                    'email' => $validated['email'],
                    'phone' => $validated['phone'],
                    'is_verified' => $emailChanged ? false : $user->customer->is_verified,
                ]);
            }

            return $user->fresh()->load(['customer', 'barber']);
        });

        if ($emailChanged) {
            $updatedUser->sendEmailVerificationNotification();
        }

        return response()->json([
            'message' => 'Profile updated successfully.',
            'data' => new UserResource($updatedUser),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $currentToken = $request->user()->currentAccessToken();

        if ($currentToken) {
            $currentToken->delete();
        } else {
            $bearerToken = $request->bearerToken();

            if ($bearerToken) {
                PersonalAccessToken::findToken($bearerToken)?->delete();
            }
        }

        return response()->json([
            'message' => 'Logged out successfully.',
        ]);
    }

    private function syncBarberAvailabilityState(User $user): User
    {
        if (! $user->isBarber() || ! $user->barber) {
            return $user;
        }

        $today = now()->toDateString();

        $isOnLeaveToday = $user->barber->leaveRequests()
            ->where('status', BarberLeaveRequest::STATUS_APPROVED)
            ->whereDate('start_date', '<=', $today)
            ->whereDate('end_date', '>=', $today)
            ->exists();

        $shouldBeActive = ! $isOnLeaveToday;

        if ($user->is_active !== $shouldBeActive) {
            $user->is_active = $shouldBeActive;
            $user->save();
        }

        if ($user->barber->is_available !== $shouldBeActive) {
            $user->barber->is_available = $shouldBeActive;
            $user->barber->save();
        }

        return $user->fresh()->load(['customer', 'barber']);
    }
}
