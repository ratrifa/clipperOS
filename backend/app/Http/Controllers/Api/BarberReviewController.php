<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Barber;
use App\Models\BarberReview;
use App\Models\Customer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BarberReviewController extends Controller
{
    public function index(Request $request)
    {
        $query = BarberReview::query()
            ->with(['barber.user', 'customer'])
            ->latest();

        if ($request->filled('barber_id')) {
            $query->where('barber_id', $request->integer('barber_id'));
        }

        if ($request->filled('rating')) {
            $query->where('rating', (float) $request->input('rating'));
        }

        return response()->json(
            $query->paginate($request->integer('per_page', 50))
        );
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'barber_id' => ['required', 'exists:barbers,id'],
            'customer_id' => ['nullable', 'exists:customers,id'],
            'customer_name' => ['nullable', 'string', 'max:255'],
            'rating' => ['required', 'numeric', 'between:1,5'],
            'comment' => ['required', 'string'],
        ]);

        $customerName = $validated['customer_name'] ?? null;

        if (! $customerName && ! empty($validated['customer_id'])) {
            $customer = Customer::find($validated['customer_id']);
            $customerName = $customer?->name;
        }

        $review = BarberReview::create([
            'barber_id' => $validated['barber_id'],
            'customer_id' => $validated['customer_id'] ?? null,
            'customer_name' => $customerName,
            'rating' => $validated['rating'],
            'comment' => $validated['comment'],
        ]);

        $this->refreshBarberRating((int) $validated['barber_id']);

        return response()->json([
            'message' => 'Review saved successfully.',
            'data' => $review->fresh()->load(['barber.user', 'customer']),
        ], JsonResponse::HTTP_CREATED);
    }

    private function refreshBarberRating(int $barberId): void
    {
        $average = BarberReview::query()
            ->where('barber_id', $barberId)
            ->avg('rating');

        if ($average === null) {
            return;
        }

        Barber::query()->whereKey($barberId)->update([
            'rating' => $average,
        ]);
    }
}
