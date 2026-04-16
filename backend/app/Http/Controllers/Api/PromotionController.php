<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PromotionResource;
use App\Models\Customer;
use App\Models\Promotion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class PromotionController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $query = Promotion::query()->latest();

        if (! $request->user()?->isAdmin()) {
            $query->active();
        }

        if ($search = $request->string('search')->toString()) {
            $query->where(function ($query) use ($search): void {
                $query->where('name', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%");
            });
        }

        return PromotionResource::collection(
            $query->paginate($request->integer('per_page', 10))
        );
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:255', 'unique:promotions,code'],
            'name' => ['required', 'string', 'max:255'],
            'type' => ['required', Rule::in([Promotion::TYPE_PERCENTAGE, Promotion::TYPE_FIXED])],
            'value' => ['required', 'numeric', 'min:0'],
            'min_spend' => ['nullable', 'numeric', 'min:0'],
            'max_discount' => ['nullable', 'numeric', 'min:0'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $validated['code'] = strtoupper($validated['code']);

        $promotion = Promotion::create($validated);

        return response()->json([
            'message' => 'Promotion created successfully.',
            'data' => new PromotionResource($promotion),
        ], JsonResponse::HTTP_CREATED);
    }

    /**
     * Display the specified resource.
     */
    public function show(Request $request, Promotion $promotion): PromotionResource
    {
        if (! $promotion->isCurrentlyAvailable() && ! $request->user()?->isAdmin()) {
            throw new NotFoundHttpException();
        }

        return new PromotionResource($promotion);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Promotion $promotion): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['sometimes', 'string', 'max:255', Rule::unique('promotions', 'code')->ignore($promotion->id)],
            'name' => ['sometimes', 'string', 'max:255'],
            'type' => ['sometimes', Rule::in([Promotion::TYPE_PERCENTAGE, Promotion::TYPE_FIXED])],
            'value' => ['sometimes', 'numeric', 'min:0'],
            'min_spend' => ['nullable', 'numeric', 'min:0'],
            'max_discount' => ['nullable', 'numeric', 'min:0'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'used_count' => ['nullable', 'integer', 'min:0'],
            'starts_at' => ['sometimes', 'date'],
            'ends_at' => ['nullable', 'date'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (isset($validated['code'])) {
            $validated['code'] = strtoupper($validated['code']);
        }

        $promotion->update($validated);

        return response()->json([
            'message' => 'Promotion updated successfully.',
            'data' => new PromotionResource($promotion->fresh()),
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Promotion $promotion): JsonResponse
    {
        $promotion->delete();

        return response()->json([], JsonResponse::HTTP_NO_CONTENT);
    }

    public function validateCode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:255'],
            'subtotal' => ['nullable', 'numeric', 'min:0'],
            'customer_id' => ['nullable', 'exists:customers,id'],
        ]);

        $promotion = Promotion::query()
            ->where('code', strtoupper($validated['code']))
            ->first();

        if (! $promotion || ! $promotion->isCurrentlyAvailable((float) ($validated['subtotal'] ?? 0))) {
            return response()->json([
                'message' => 'Promotion code is invalid or unavailable.',
            ], JsonResponse::HTTP_UNPROCESSABLE_ENTITY);
        }

        $subtotal = (float) ($validated['subtotal'] ?? 0);
        $customerId = isset($validated['customer_id']) ? (int) $validated['customer_id'] : null;

        if ($customerId !== null) {
            $customer = Customer::query()->findOrFail($customerId);

            if ($promotion->hasBeenUsedByCustomer($customer)) {
                return response()->json([
                    'message' => 'Promotion code has already been used by this member.',
                ], JsonResponse::HTTP_UNPROCESSABLE_ENTITY);
            }
        }

        return response()->json([
            'message' => 'Promotion code is valid.',
            'discount' => $promotion->discountFor($subtotal),
            'data' => new PromotionResource($promotion),
        ]);
    }
}
