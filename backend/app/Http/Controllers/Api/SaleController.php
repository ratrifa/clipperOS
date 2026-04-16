<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\SaleResource;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Promotion;
use App\Models\Sale;
use App\Models\Service;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

class SaleController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $query = $this->scopedQuery($request);

        if ($search = $request->string('search')->toString()) {
            $query->where('sale_number', 'like', "%{$search}%");
        }

        if ($status = $request->string('status')->toString()) {
            $query->where('status', $status);
        }

        if ($paymentMethod = $request->string('payment_method')->toString()) {
            $query->where('payment_method', $paymentMethod);
        }

        return SaleResource::collection(
            $query->paginate($request->integer('per_page', 10))
        );
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'customer_id' => ['nullable', 'exists:customers,id'],
            'barber_id' => ['nullable', 'exists:barbers,id'],
            'booking_id' => ['nullable', 'exists:bookings,id'],
            'promotion_code' => ['nullable', 'string', 'max:255'],
            'payment_method' => ['required', Rule::in(['cash', 'card', 'transfer', 'ewallet'])],
            'status' => ['nullable', Rule::in([Sale::STATUS_PAID, Sale::STATUS_REFUNDED, Sale::STATUS_VOID])],
            'tax_rate' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.type' => ['required', Rule::in(['service', 'product'])],
            'items.*.service_id' => ['nullable', 'exists:services,id'],
            'items.*.product_id' => ['nullable', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
        ]);

        $preparedItems = [];
        $subtotal = 0.0;

        foreach ($validated['items'] as $item) {
            if ($item['type'] === 'service') {
                $service = Service::query()->findOrFail($item['service_id'] ?? 0);

                if (! $service->is_active) {
                    throw ValidationException::withMessages([
                        'items' => ["Service {$service->name} is not active."],
                    ]);
                }

                $lineTotal = $service->price * $item['quantity'];
                $subtotal += $lineTotal;

                $preparedItems[] = [
                    'item_type' => 'service',
                    'service_id' => $service->id,
                    'product_id' => null,
                    'name' => $service->name,
                    'quantity' => $item['quantity'],
                    'unit_price' => $service->price,
                    'line_total' => $lineTotal,
                ];

                continue;
            }

            $product = Product::query()->findOrFail($item['product_id'] ?? 0);

            if ($product->stock < $item['quantity']) {
                throw ValidationException::withMessages([
                    'items' => ["Stock for {$product->name} is insufficient."],
                ]);
            }

            $lineTotal = $product->price * $item['quantity'];
            $subtotal += $lineTotal;

            $preparedItems[] = [
                'item_type' => 'product',
                'service_id' => null,
                'product_id' => $product->id,
                'name' => $product->name,
                'quantity' => $item['quantity'],
                'unit_price' => $product->price,
                'line_total' => $lineTotal,
            ];
        }

        $promotion = $this->resolvePromotion(
            $validated['promotion_code'] ?? null,
            $subtotal,
            $validated['customer_id'] ?? null
        );
        $discount = $promotion?->discountFor($subtotal) ?? 0;
        $taxRate = (float) ($validated['tax_rate'] ?? 0.08);
        $tax = round(($subtotal - $discount) * $taxRate, 2);
        $total = $subtotal - $discount + $tax;
        $status = $validated['status'] ?? Sale::STATUS_PAID;

        $sale = DB::transaction(function () use ($request, $validated, $preparedItems, $promotion, $subtotal, $discount, $tax, $total, $status): Sale {
            $sale = Sale::create([
                'customer_id' => $validated['customer_id'] ?? null,
                'barber_id' => $validated['barber_id'] ?? null,
                'booking_id' => $validated['booking_id'] ?? null,
                'promotion_id' => $promotion?->id,
                'cashier_id' => $request->user()?->id,
                'subtotal' => $subtotal,
                'discount' => $discount,
                'tax' => $tax,
                'total' => $total,
                'payment_method' => $validated['payment_method'],
                'status' => $status,
                'notes' => $validated['notes'] ?? null,
            ]);

            foreach ($preparedItems as $preparedItem) {
                $sale->items()->create($preparedItem);

                if ($status === Sale::STATUS_PAID && $preparedItem['item_type'] === 'product') {
                    Product::query()->whereKey($preparedItem['product_id'])->decrement('stock', $preparedItem['quantity']);
                }
            }

            if ($status === Sale::STATUS_PAID && $promotion) {
                $promotion->increment('used_count');
            }

            if ($validated['booking_id'] ?? false) {
                Booking::query()->whereKey($validated['booking_id'])->update([
                    'status' => Booking::STATUS_COMPLETED,
                ]);
            }

            return $sale;
        });

        $sale->customer?->refreshMetrics();
        $sale->barber?->refreshMetrics();

        return response()->json([
            'message' => 'Sale created successfully.',
            'data' => new SaleResource(
                $sale->load(['customer.user', 'barber.user', 'promotion', 'booking.service', 'cashier', 'items'])
            ),
        ], Response::HTTP_CREATED);
    }

    /**
     * Display the specified resource.
     */
    public function show(Request $request, Sale $sale): SaleResource
    {
        $this->authorizeSale($request, $sale);

        return new SaleResource(
            $sale->load(['customer.user', 'barber.user', 'promotion', 'booking.service', 'cashier', 'items'])
        );
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Sale $sale): JsonResponse
    {
        $validated = $request->validate([
            'payment_method' => ['sometimes', Rule::in(['cash', 'card', 'transfer', 'ewallet'])],
            'status' => ['sometimes', Rule::in([Sale::STATUS_PAID, Sale::STATUS_REFUNDED, Sale::STATUS_VOID])],
            'notes' => ['nullable', 'string'],
        ]);

        $previousStatus = $sale->status;
        $sale->load(['items', 'promotion']);

        DB::transaction(function () use ($sale, $validated, $previousStatus): void {
            $sale->update($validated);

            if ($previousStatus === Sale::STATUS_PAID && $sale->status !== Sale::STATUS_PAID) {
                $this->restockProducts($sale);
                if ($sale->promotion) {
                    $sale->promotion->decrement('used_count');
                }
            }

            if ($previousStatus !== Sale::STATUS_PAID && $sale->status === Sale::STATUS_PAID) {
                $this->deductProducts($sale);
                if ($sale->promotion) {
                    $sale->promotion->increment('used_count');
                }
            }
        });

        $sale->customer?->refreshMetrics();
        $sale->barber?->refreshMetrics();

        return response()->json([
            'message' => 'Sale updated successfully.',
            'data' => new SaleResource(
                $sale->fresh()->load(['customer.user', 'barber.user', 'promotion', 'booking.service', 'cashier', 'items'])
            ),
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Sale $sale): JsonResponse
    {
        $sale->load(['items', 'promotion']);

        DB::transaction(function () use ($sale): void {
            if ($sale->status === Sale::STATUS_PAID) {
                $this->restockProducts($sale);

                if ($sale->promotion) {
                    $sale->promotion->decrement('used_count');
                }
            }

            $sale->delete();
        });

        return response()->json([], Response::HTTP_NO_CONTENT);
    }

    private function scopedQuery(Request $request): Builder
    {
        $user = $request->user();

        $query = Sale::query()
            ->with(['customer.user', 'barber.user', 'promotion', 'booking.service', 'cashier', 'items'])
            ->latest('sold_at');

        if ($user->isAdmin()) {
            return $query;
        }

        if ($user->isBarber()) {
            return $query->where('barber_id', $user->barber?->id ?? 0);
        }

        if ($user->isCustomer()) {
            return $query->where('customer_id', $user->customer?->id ?? 0);
        }

        abort(Response::HTTP_FORBIDDEN);
    }

    private function authorizeSale(Request $request, Sale $sale): void
    {
        $user = $request->user();

        if ($user->isAdmin()) {
            return;
        }

        if ($user->isBarber() && $sale->barber_id === $user->barber?->id) {
            return;
        }

        if ($user->isCustomer() && $sale->customer_id === $user->customer?->id) {
            return;
        }

        abort(Response::HTTP_FORBIDDEN);
    }

    private function resolvePromotion(?string $code, float $subtotal, ?int $customerId = null): ?Promotion
    {
        if (blank($code)) {
            return null;
        }

        $promotion = Promotion::query()
            ->where('code', strtoupper($code))
            ->first();

        if (! $promotion || ! $promotion->isCurrentlyAvailable($subtotal)) {
            throw ValidationException::withMessages([
                'promotion_code' => ['Promotion code is invalid or unavailable.'],
            ]);
        }

        if ($customerId !== null) {
            $customer = Customer::query()->find($customerId);

            if ($customer && $promotion->hasBeenUsedByCustomer($customer)) {
                throw ValidationException::withMessages([
                    'promotion_code' => ['This promotion has already been used by this member.'],
                ]);
            }
        }

        return $promotion;
    }

    private function deductProducts(Sale $sale): void
    {
        foreach ($sale->items as $item) {
            if ($item->item_type !== 'product' || ! $item->product_id) {
                continue;
            }

            $product = Product::query()->find($item->product_id);

            if (! $product || $product->stock < $item->quantity) {
                throw ValidationException::withMessages([
                    'items' => ["Stock for {$item->name} is insufficient."],
                ]);
            }

            $product->decrement('stock', $item->quantity);
        }
    }

    private function restockProducts(Sale $sale): void
    {
        foreach ($sale->items as $item) {
            if ($item->item_type !== 'product' || ! $item->product_id) {
                continue;
            }

            Product::query()->whereKey($item->product_id)->increment('stock', $item->quantity);
        }
    }
}
