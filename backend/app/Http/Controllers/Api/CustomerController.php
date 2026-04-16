<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CustomerResource;
use App\Models\Customer;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CustomerController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $query = Customer::query()->with('user')->latest();

        if ($search = $request->string('search')->toString()) {
            $query->where(function ($query) use ($search): void {
                $query->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%");
            });
        }

        if ($request->filled('verified')) {
            $query->where('is_verified', filter_var($request->input('verified'), FILTER_VALIDATE_BOOL));
        }

        return CustomerResource::collection(
            $query->paginate($request->integer('per_page', 10))
        );
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'user_id' => ['nullable', 'exists:users,id', 'unique:customers,user_id'],
            'name' => ['required', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255', 'unique:customers,email'],
            'phone' => ['required', 'string', 'max:30', 'unique:customers,phone'],
            'member_since' => ['nullable', 'date'],
            'is_verified' => ['sometimes', 'boolean'],
            'notes' => ['nullable', 'string'],
        ]);

        if (! empty($validated['user_id'])) {
            $user = User::findOrFail($validated['user_id']);
            $user->update([
                'name' => $validated['name'],
                'email' => $validated['email'] ?? $user->email,
                'phone' => $validated['phone'],
                'role' => User::ROLE_CUSTOMER,
            ]);
        }

        $customer = Customer::create($validated)->load('user');

        return response()->json([
            'message' => 'Customer created successfully.',
            'data' => new CustomerResource($customer),
        ], JsonResponse::HTTP_CREATED);
    }

    /**
     * Display the specified resource.
     */
    public function show(Customer $customer): CustomerResource
    {
        return new CustomerResource($customer->load('user'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Customer $customer): JsonResponse
    {
        $validated = $request->validate([
            'user_id' => ['nullable', 'exists:users,id', Rule::unique('customers', 'user_id')->ignore($customer->id)],
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255', Rule::unique('customers', 'email')->ignore($customer->id)],
            'phone' => ['sometimes', 'string', 'max:30', Rule::unique('customers', 'phone')->ignore($customer->id)],
            'member_since' => ['nullable', 'date'],
            'is_verified' => ['sometimes', 'boolean'],
            'notes' => ['nullable', 'string'],
        ]);

        $customer->update($validated);

        if ($customer->user) {
            $customer->user->update([
                'name' => $validated['name'] ?? $customer->user->name,
                'email' => $validated['email'] ?? $customer->user->email,
                'phone' => $validated['phone'] ?? $customer->user->phone,
                'role' => User::ROLE_CUSTOMER,
            ]);
        }

        return response()->json([
            'message' => 'Customer updated successfully.',
            'data' => new CustomerResource($customer->fresh()->load('user')),
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Customer $customer): JsonResponse
    {
        $customer->delete();

        return response()->json([], JsonResponse::HTTP_NO_CONTENT);
    }
}
