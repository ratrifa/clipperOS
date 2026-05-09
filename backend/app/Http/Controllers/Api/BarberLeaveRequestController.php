<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Barber;
use App\Models\BarberLeaveRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class BarberLeaveRequestController extends Controller
{
    public function indexForBarber(Request $request): JsonResponse
    {
        $barber = $request->user()?->barber;

        if (! $barber) {
            return response()->json([
                'message' => 'Barber profile not found for the authenticated user.',
            ], Response::HTTP_FORBIDDEN);
        }

        $query = BarberLeaveRequest::query()
            ->with(['barber.user', 'reviewedBy'])
            ->where('barber_id', $barber->id)
            ->latest('requested_at');

        if ($status = $request->string('status')->toString()) {
            $query->where('status', $status);
        }

        return response()->json(
            $query->paginate($request->integer('per_page', 50))
        );
    }

    public function storeForBarber(Request $request): JsonResponse
    {
        $barber = $request->user()?->barber;

        if (! $barber) {
            return response()->json([
                'message' => 'Barber profile not found for the authenticated user.',
            ], Response::HTTP_FORBIDDEN);
        }

        $validated = $request->validate([
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'reason' => ['nullable', 'string'],
        ]);

        $leaveRequest = BarberLeaveRequest::create([
            'barber_id' => $barber->id,
            'start_date' => $validated['start_date'],
            'end_date' => $validated['end_date'],
            'reason' => $validated['reason'] ?? null,
            'status' => BarberLeaveRequest::STATUS_PENDING,
            'requested_at' => now(),
        ]);

        $this->syncBarberAvailability($barber);

        return response()->json([
            'message' => 'Leave request created successfully.',
            'data' => $leaveRequest->fresh()->load(['barber.user', 'reviewedBy']),
        ], JsonResponse::HTTP_CREATED);
    }

    public function destroyForBarber(Request $request, BarberLeaveRequest $barberLeaveRequest): JsonResponse
    {
        $barber = $request->user()?->barber;

        if (! $barber || $barberLeaveRequest->barber_id !== $barber->id) {
            return response()->json([
                'message' => 'You are not authorized to delete this leave request.',
            ], Response::HTTP_FORBIDDEN);
        }

        if ($barberLeaveRequest->status !== BarberLeaveRequest::STATUS_PENDING) {
            return response()->json([
                'message' => 'Only pending leave requests can be deleted.',
            ], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $barberLeaveRequest->delete();

        $this->syncBarberAvailability($barber);

        return response()->json([], JsonResponse::HTTP_NO_CONTENT);
    }

    public function index(Request $request)
    {
        $query = BarberLeaveRequest::query()
            ->with(['barber.user', 'reviewedBy'])
            ->latest('requested_at');

        if ($request->filled('barber_id')) {
            $query->where('barber_id', $request->integer('barber_id'));
        }

        if ($status = $request->string('status')->toString()) {
            $query->where('status', $status);
        }

        return response()->json(
            $query->paginate($request->integer('per_page', 50))
        );
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'barber_id' => ['required', 'exists:barbers,id'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'reason' => ['nullable', 'string'],
            'status' => ['sometimes', Rule::in([
                BarberLeaveRequest::STATUS_PENDING,
                BarberLeaveRequest::STATUS_APPROVED,
                BarberLeaveRequest::STATUS_REJECTED,
            ])],
        ]);

        $leaveRequest = BarberLeaveRequest::create([
            'barber_id' => $validated['barber_id'],
            'start_date' => $validated['start_date'],
            'end_date' => $validated['end_date'],
            'reason' => $validated['reason'] ?? null,
            'status' => $validated['status'] ?? BarberLeaveRequest::STATUS_PENDING,
            'requested_at' => now(),
            'reviewed_at' => isset($validated['status']) && $validated['status'] !== BarberLeaveRequest::STATUS_PENDING
                ? now()
                : null,
            'reviewed_by_user_id' => isset($validated['status']) && $validated['status'] !== BarberLeaveRequest::STATUS_PENDING
                ? $request->user()?->id
                : null,
        ]);

        $this->syncBarberAvailability($leaveRequest->barber);

        return response()->json([
            'message' => 'Leave request created successfully.',
            'data' => $leaveRequest->fresh()->load(['barber.user', 'reviewedBy']),
        ], JsonResponse::HTTP_CREATED);
    }

    public function update(Request $request, BarberLeaveRequest $barberLeaveRequest): JsonResponse
    {
        $validated = $request->validate([
            'start_date' => ['sometimes', 'date'],
            'end_date' => ['sometimes', 'date', 'after_or_equal:start_date'],
            'reason' => ['nullable', 'string'],
            'status' => ['sometimes', Rule::in([
                BarberLeaveRequest::STATUS_PENDING,
                BarberLeaveRequest::STATUS_APPROVED,
                BarberLeaveRequest::STATUS_REJECTED,
            ])],
        ]);

        if (
            isset($validated['start_date'])
            && ! isset($validated['end_date'])
            && $barberLeaveRequest->end_date
            && $validated['start_date'] > (string) $barberLeaveRequest->end_date
        ) {
            return response()->json([
                'message' => 'The start date must be before or equal to end date.',
                'errors' => [
                    'start_date' => ['The start date must be before or equal to end date.'],
                ],
            ], JsonResponse::HTTP_UNPROCESSABLE_ENTITY);
        }

        if (
            isset($validated['end_date'])
            && ! isset($validated['start_date'])
            && $barberLeaveRequest->start_date
            && $validated['end_date'] < (string) $barberLeaveRequest->start_date
        ) {
            return response()->json([
                'message' => 'The end date must be after or equal to start date.',
                'errors' => [
                    'end_date' => ['The end date must be after or equal to start date.'],
                ],
            ], JsonResponse::HTTP_UNPROCESSABLE_ENTITY);
        }

        if (isset($validated['status']) && $validated['status'] !== BarberLeaveRequest::STATUS_PENDING) {
            $validated['reviewed_at'] = now();
            $validated['reviewed_by_user_id'] = $request->user()?->id;
        }

        $barberLeaveRequest->update($validated);
        $barberLeaveRequest->refresh();

        $this->syncBarberAvailability($barberLeaveRequest->barber);

        return response()->json([
            'message' => 'Leave request updated successfully.',
            'data' => $barberLeaveRequest->load(['barber.user', 'reviewedBy']),
        ]);
    }

    public function destroy(BarberLeaveRequest $barberLeaveRequest): JsonResponse
    {
        $barber = $barberLeaveRequest->barber;
        $barberLeaveRequest->delete();

        $this->syncBarberAvailability($barber);

        return response()->json([], JsonResponse::HTTP_NO_CONTENT);
    }

    private function syncBarberAvailability(?Barber $barber): void
    {
        if (! $barber) {
            return;
        }

        $today = now()->toDateString();

        $isOnLeaveToday = $barber->leaveRequests()
            ->where('status', BarberLeaveRequest::STATUS_APPROVED)
            ->whereDate('start_date', '<=', $today)
            ->whereDate('end_date', '>=', $today)
            ->exists();

        $barber->update([
            'is_available' => ! $isOnLeaveToday,
        ]);

        if ($barber->user) {
            $barber->user->update([
                'is_active' => ! $isOnLeaveToday,
            ]);
        }
    }
}
