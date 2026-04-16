<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\BookingResource;
use App\Models\Barber;
use App\Models\BarberLeaveRequest;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Service;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

class BookingController extends Controller
{
    public function availability(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'date' => ['required', 'date'],
            'barber_id' => ['required', 'exists:barbers,id'],
        ]);

        $bookings = Booking::query()
            ->where('barber_id', (int) $validated['barber_id'])
            ->whereDate('schedule_at', $validated['date'])
            ->whereIn('status', [
                Booking::STATUS_PENDING,
                Booking::STATUS_CONFIRMED,
                Booking::STATUS_IN_PROGRESS,
            ])
            ->orderBy('schedule_at')
            ->get(['booking_number', 'status', 'schedule_at', 'end_at']);

        return response()->json([
            'data' => $bookings,
        ]);
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $query = $this->scopedQuery($request);

        if ($status = $request->string('status')->toString()) {
            $query->where('status', $status);
        }

        if ($date = $request->string('date')->toString()) {
            $query->whereDate('schedule_at', $date);
        }

        if ($request->filled('barber_id') && $request->user()?->isAdmin()) {
            $query->where('barber_id', $request->integer('barber_id'));
        }

        if ($search = $request->string('search')->toString()) {
            $query->where(function (Builder $query) use ($search): void {
                $query->where('booking_number', 'like', "%{$search}%")
                    ->orWhereHas('customer', function (Builder $customerQuery) use ($search): void {
                        $customerQuery->where('name', 'like', "%{$search}%")
                            ->orWhere('phone', 'like', "%{$search}%");
                    });
            });
        }

        return BookingResource::collection(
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
            'customer_name' => ['nullable', 'string', 'max:255'],
            'customer_email' => ['nullable', 'email', 'max:255'],
            'customer_phone' => ['nullable', 'string', 'max:30'],
            'service_id' => ['required', 'exists:services,id'],
            'barber_id' => ['required', 'exists:barbers,id'],
            'schedule_at' => ['required', 'date', 'after_or_equal:now'],
            'notes' => ['nullable', 'string'],
            'source' => ['nullable', Rule::in(['web', 'guest', 'admin', 'pos'])],
        ]);

        $service = Service::query()->findOrFail($validated['service_id']);
        $barber = Barber::query()->findOrFail($validated['barber_id']);

        if (! $service->is_active) {
            throw ValidationException::withMessages([
                'service_id' => ['The selected service is not active.'],
            ]);
        }

        if (! $barber->is_available && ! $request->user()?->isAdmin()) {
            throw ValidationException::withMessages([
                'barber_id' => ['The selected barber is currently unavailable.'],
            ]);
        }

        $scheduleAt = Carbon::parse($validated['schedule_at']);
        $endAt = $scheduleAt->copy()->addMinutes($service->duration_minutes);

        $this->ensureBarberNotOnLeave($barber->id, $scheduleAt);
        $this->ensureBarberAvailability($barber->id, $scheduleAt, $endAt);

        $customer = $this->resolveCustomer($validated, $request->user());

        $booking = DB::transaction(function () use ($validated, $customer, $barber, $service, $scheduleAt, $endAt): Booking {
            return Booking::create([
                'customer_id' => $customer->id,
                'barber_id' => $barber->id,
                'service_id' => $service->id,
                'schedule_at' => $scheduleAt,
                'end_at' => $endAt,
                'status' => Booking::STATUS_CONFIRMED,
                'price' => $service->price,
                'source' => $validated['source'] ?? 'web',
                'notes' => $validated['notes'] ?? null,
            ]);
        });

        $barber->refreshMetrics();

        return response()->json([
            'message' => 'Booking created successfully.',
            'data' => new BookingResource(
                $booking->load(['customer.user', 'barber.user', 'service'])
            ),
        ], Response::HTTP_CREATED);
    }

    /**
     * Display the specified resource.
     */
    public function show(Request $request, Booking $booking): BookingResource
    {
        $this->authorizeBooking($request, $booking);

        return new BookingResource(
            $booking->load(['customer.user', 'barber.user', 'service'])
        );
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Booking $booking): JsonResponse
    {
        $this->authorizeBooking($request, $booking);

        $user = $request->user();

        if ($user->isAdmin()) {
            $validated = $request->validate([
                'customer_id' => ['sometimes', 'exists:customers,id'],
                'service_id' => ['sometimes', 'exists:services,id'],
                'barber_id' => ['sometimes', 'exists:barbers,id'],
                'schedule_at' => ['sometimes', 'date', 'after_or_equal:now'],
                'status' => ['sometimes', Rule::in([
                    Booking::STATUS_PENDING,
                    Booking::STATUS_CONFIRMED,
                    Booking::STATUS_IN_PROGRESS,
                    Booking::STATUS_COMPLETED,
                    Booking::STATUS_CANCELLED,
                ])],
                'notes' => ['nullable', 'string'],
                'source' => ['nullable', Rule::in(['web', 'guest', 'admin', 'pos'])],
            ]);
        } elseif ($user->isBarber()) {
            $validated = $request->validate([
                'status' => ['sometimes', Rule::in([
                    Booking::STATUS_CONFIRMED,
                    Booking::STATUS_IN_PROGRESS,
                    Booking::STATUS_COMPLETED,
                    Booking::STATUS_CANCELLED,
                ])],
                'notes' => ['nullable', 'string'],
            ]);
        } else {
            $validated = $request->validate([
                'status' => ['sometimes', Rule::in([Booking::STATUS_CANCELLED])],
                'notes' => ['nullable', 'string'],
            ]);
        }

        $service = $booking->service;
        $barber = $booking->barber;
        $scheduleAt = $booking->schedule_at->copy();
        $endAt = $booking->end_at->copy();

        if ($user->isAdmin()) {
            if (isset($validated['service_id'])) {
                $service = Service::query()->findOrFail($validated['service_id']);
            }

            if (isset($validated['barber_id'])) {
                $barber = Barber::query()->findOrFail($validated['barber_id']);
            }

            if (isset($validated['schedule_at'])) {
                $scheduleAt = Carbon::parse($validated['schedule_at']);
            }

            if (
                isset($validated['service_id']) ||
                isset($validated['barber_id']) ||
                isset($validated['schedule_at'])
            ) {
                $endAt = $scheduleAt->copy()->addMinutes($service->duration_minutes);
                $this->ensureBarberNotOnLeave($barber->id, $scheduleAt);
                $this->ensureBarberAvailability($barber->id, $scheduleAt, $endAt, $booking->id);

                $validated['end_at'] = $endAt;
                $validated['price'] = $service->price;
            }
        }

        $booking->update($validated);

        if ($user->isAdmin() && isset($validated['customer_id'])) {
            $booking->customer_id = $validated['customer_id'];
            $booking->save();
        }

        $booking->refresh();
        $booking->customer?->refreshMetrics();
        $booking->barber?->refreshMetrics();

        return response()->json([
            'message' => 'Booking updated successfully.',
            'data' => new BookingResource($booking->load(['customer.user', 'barber.user', 'service'])),
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Booking $booking): JsonResponse
    {
        $booking->delete();

        return response()->json([], Response::HTTP_NO_CONTENT);
    }

    private function scopedQuery(Request $request): Builder
    {
        $user = $request->user();

        $query = Booking::query()
            ->with(['customer.user', 'barber.user', 'service'])
            ->latest('schedule_at');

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

    private function authorizeBooking(Request $request, Booking $booking): void
    {
        $user = $request->user();

        if ($user->isAdmin()) {
            return;
        }

        if ($user->isBarber() && $booking->barber_id === $user->barber?->id) {
            return;
        }

        if ($user->isCustomer() && $booking->customer_id === $user->customer?->id) {
            return;
        }

        abort(Response::HTTP_FORBIDDEN);
    }

    private function resolveCustomer(array $validated, ?User $user): Customer
    {
        if (! empty($validated['customer_id'])) {
            return Customer::query()->findOrFail($validated['customer_id']);
        }

        if ($user?->isCustomer()) {
            $customer = $user->customer ?? Customer::create([
                'user_id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'member_since' => now()->toDateString(),
                'is_verified' => $user->hasVerifiedEmail(),
            ]);

            $customer->update([
                'name' => $validated['customer_name'] ?? $customer->name,
                'email' => $validated['customer_email'] ?? $customer->email,
                'phone' => $validated['customer_phone'] ?? $customer->phone,
                'is_verified' => $user->hasVerifiedEmail(),
            ]);

            return $customer->fresh();
        }

        if (blank($validated['customer_name'] ?? null) || blank($validated['customer_phone'] ?? null)) {
            throw ValidationException::withMessages([
                'customer_name' => ['Customer name is required for guest bookings.'],
                'customer_phone' => ['Customer phone is required for guest bookings.'],
            ]);
        }

        $customer = Customer::query()
            ->when(
                filled($validated['customer_email'] ?? null),
                fn (Builder $query): Builder => $query->where('email', $validated['customer_email'])
            )
            ->orWhere('phone', $validated['customer_phone'])
            ->first();

        if (! $customer) {
            $customer = new Customer();
        }

        $customer->fill([
            'name' => $validated['customer_name'],
            'email' => $validated['customer_email'] ?? $customer->email,
            'phone' => $validated['customer_phone'],
            'member_since' => $customer->member_since ?? now()->toDateString(),
            'is_verified' => filled($validated['customer_email'] ?? null),
        ])->save();

        return $customer;
    }

    private function ensureBarberAvailability(int $barberId, Carbon $scheduleAt, Carbon $endAt, ?int $ignoreBookingId = null): void
    {
        $query = Booking::query()
            ->where('barber_id', $barberId)
            ->whereIn('status', [
                Booking::STATUS_PENDING,
                Booking::STATUS_CONFIRMED,
                Booking::STATUS_IN_PROGRESS,
            ])
            ->where('schedule_at', '<', $endAt)
            ->where('end_at', '>', $scheduleAt);

        if ($ignoreBookingId !== null) {
            $query->whereKeyNot($ignoreBookingId);
        }

        if ($query->exists()) {
            throw ValidationException::withMessages([
                'schedule_at' => ['The selected time slot is no longer available for this barber.'],
            ]);
        }
    }

    private function ensureBarberNotOnLeave(int $barberId, Carbon $scheduleAt): void
    {
        $isOnLeave = BarberLeaveRequest::query()
            ->where('barber_id', $barberId)
            ->where('status', BarberLeaveRequest::STATUS_APPROVED)
            ->whereDate('start_date', '<=', $scheduleAt->toDateString())
            ->whereDate('end_date', '>=', $scheduleAt->toDateString())
            ->exists();

        if ($isOnLeave) {
            throw ValidationException::withMessages([
                'schedule_at' => ['The selected barber is on leave at the selected date.'],
            ]);
        }
    }
}
