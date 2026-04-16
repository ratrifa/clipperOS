<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\BarberResource;
use App\Models\Barber;
use App\Models\BarberLeaveRequest;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class BarberController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $request->validate([
            'date' => ['nullable', 'date'],
        ]);

        $query = Barber::query()->with('user')->orderByDesc('is_available')->orderBy('display_name');

        $targetDate = null;
        if ($request->filled('date')) {
            $targetDate = Carbon::parse($request->string('date')->toString())->toDateString();
        }

        if (! $request->user()?->isAdmin()) {
            $query->where('is_available', true)
                ->where(function ($innerQuery): void {
                    $innerQuery->whereNull('user_id')
                        ->orWhereHas('user', function ($userQuery): void {
                            $userQuery->where('is_active', true);
                        });
                });
        }

        if ($targetDate) {
            $query->whereDoesntHave('leaveRequests', function ($leaveQuery) use ($targetDate): void {
                $leaveQuery->where('status', BarberLeaveRequest::STATUS_APPROVED)
                    ->whereDate('start_date', '<=', $targetDate)
                    ->whereDate('end_date', '>=', $targetDate);
            });
        }

        if ($search = $request->string('search')->toString()) {
            $query->where('display_name', 'like', "%{$search}%");
        }

        return BarberResource::collection(
            $query->paginate($request->integer('per_page', 10))
        );
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'user_id' => ['nullable', 'exists:users,id', 'unique:barbers,user_id'],
            'display_name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30', 'unique:users,phone'],
            'rating' => ['nullable', 'numeric', 'between:0,5'],
            'total_bookings' => ['nullable', 'integer', 'min:0'],
            'is_available' => ['sometimes', 'boolean'],
            'bio' => ['nullable', 'string'],
            'email' => ['nullable', 'email', 'max:255', 'unique:users,email'],
            'password' => ['nullable', 'string', 'min:8'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (
            empty($validated['user_id'])
            && (
                (filled($validated['email'] ?? null) && blank($validated['password'] ?? null))
                || (blank($validated['email'] ?? null) && filled($validated['password'] ?? null))
            )
        ) {
            throw ValidationException::withMessages([
                'email' => ['Email and password must both be provided to create a barber login account.'],
                'password' => ['Email and password must both be provided to create a barber login account.'],
            ]);
        }

        $barber = DB::transaction(function () use ($validated): Barber {
            $user = null;

            if (! empty($validated['user_id'])) {
                $user = User::findOrFail($validated['user_id']);
            } elseif (! empty($validated['email']) && ! empty($validated['password'])) {
                $user = User::create([
                    'name' => $validated['display_name'],
                    'email' => $validated['email'],
                    'phone' => $validated['phone'] ?? null,
                    'password' => $validated['password'],
                    'role' => User::ROLE_BARBER,
                    'is_active' => $validated['is_active'] ?? true,
                ]);
            }

            $barber = Barber::create([
                'user_id' => $user?->id,
                'display_name' => $validated['display_name'],
                'phone' => $validated['phone'] ?? null,
                'rating' => $validated['rating'] ?? 0,
                'total_bookings' => $validated['total_bookings'] ?? 0,
                'is_available' => $validated['is_available'] ?? true,
                'bio' => $validated['bio'] ?? null,
            ]);

            if ($user) {
                $user->update([
                    'name' => $validated['display_name'],
                    'phone' => $validated['phone'] ?? $user->phone,
                    'role' => User::ROLE_BARBER,
                    'is_active' => $validated['is_active'] ?? $user->is_active,
                ]);
            }

            return $barber;
        });

        return response()->json([
            'message' => 'Barber created successfully.',
            'data' => new BarberResource($barber->load('user')),
        ], JsonResponse::HTTP_CREATED);
    }

    /**
     * Display the specified resource.
     */
    public function show(Request $request, Barber $barber): BarberResource
    {
        if (! $barber->is_available && ! $request->user()?->isAdmin()) {
            throw new NotFoundHttpException();
        }

        return new BarberResource($barber->load('user'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Barber $barber): JsonResponse
    {
        $validated = $request->validate([
            'user_id' => ['nullable', 'exists:users,id', Rule::unique('barbers', 'user_id')->ignore($barber->id)],
            'display_name' => ['sometimes', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30', Rule::unique('users', 'phone')->ignore($barber->user_id)],
            'rating' => ['nullable', 'numeric', 'between:0,5'],
            'total_bookings' => ['nullable', 'integer', 'min:0'],
            'is_available' => ['sometimes', 'boolean'],
            'bio' => ['nullable', 'string'],
            'email' => ['nullable', 'email', 'max:255', Rule::unique('users', 'email')->ignore($barber->user_id)],
            'password' => ['nullable', 'string', 'min:8'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $barber = DB::transaction(function () use ($validated, $barber): Barber {
            $barber->update([
                'user_id' => $validated['user_id'] ?? $barber->user_id,
                'display_name' => $validated['display_name'] ?? $barber->display_name,
                'phone' => $validated['phone'] ?? $barber->phone,
                'rating' => $validated['rating'] ?? $barber->rating,
                'total_bookings' => $validated['total_bookings'] ?? $barber->total_bookings,
                'is_available' => $validated['is_available'] ?? $barber->is_available,
                'bio' => array_key_exists('bio', $validated) ? $validated['bio'] : $barber->bio,
            ]);

            $barber->refresh();
            $barber->load('user');

            if (! $barber->user && ! empty($validated['email']) && ! empty($validated['password'])) {
                $user = User::create([
                    'name' => $validated['display_name'] ?? $barber->display_name,
                    'email' => $validated['email'],
                    'phone' => $validated['phone'] ?? $barber->phone,
                    'password' => $validated['password'],
                    'role' => User::ROLE_BARBER,
                    'is_active' => $validated['is_active'] ?? true,
                ]);

                $barber->user_id = $user->id;
                $barber->save();
                $barber->load('user');
            }

            if ($barber->user) {
                $userPayload = [
                    'name' => $validated['display_name'] ?? $barber->user->name,
                    'phone' => $validated['phone'] ?? $barber->user->phone,
                    'email' => $validated['email'] ?? $barber->user->email,
                    'role' => User::ROLE_BARBER,
                    'is_active' => $validated['is_active'] ?? $barber->user->is_active,
                ];

                if (! empty($validated['password'])) {
                    $userPayload['password'] = $validated['password'];
                }

                $barber->user->update($userPayload);
            }

            return $barber;
        });

        return response()->json([
            'message' => 'Barber updated successfully.',
            'data' => new BarberResource($barber->fresh()->load('user')),
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Barber $barber): JsonResponse
    {
        DB::transaction(function () use ($barber): void {
            $user = $barber->user;
            $barber->delete();

            if ($user) {
                $user->delete();
            }
        });

        return response()->json([], JsonResponse::HTTP_NO_CONTENT);
    }
}
