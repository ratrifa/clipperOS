<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Barber;
use App\Models\BarberScheduleOverride;
use App\Models\BarberWorkSchedule;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BarberScheduleController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'barber_id' => ['required', 'exists:barbers,id'],
        ]);

        $barberId = (int) $validated['barber_id'];

        $weeklyRecords = BarberWorkSchedule::query()
            ->where('barber_id', $barberId)
            ->get()
            ->keyBy('day_of_week');

        $weekly = collect(range(1, 7))->map(function (int $dayOfWeek) use ($weeklyRecords): array {
            $record = $weeklyRecords->get($dayOfWeek);

            return [
                'day_of_week' => $dayOfWeek,
                'is_off' => $record?->is_off ?? false,
                'start_time' => $record?->start_time ?? '09:00:00',
                'end_time' => $record?->end_time ?? '19:00:00',
            ];
        })->values();

        $overrides = BarberScheduleOverride::query()
            ->where('barber_id', $barberId)
            ->orderBy('date')
            ->get();

        return response()->json([
            'data' => [
                'barber_id' => $barberId,
                'weekly' => $weekly,
                'overrides' => $overrides,
            ],
        ]);
    }

    public function upsertWeekly(Request $request, Barber $barber): JsonResponse
    {
        $validated = $request->validate([
            'weekly' => ['required', 'array', 'min:1'],
            'weekly.*.day_of_week' => ['required', 'integer', 'between:1,7'],
            'weekly.*.is_off' => ['required', 'boolean'],
            'weekly.*.start_time' => ['nullable', 'date_format:H:i:s'],
            'weekly.*.end_time' => ['nullable', 'date_format:H:i:s'],
        ]);

        foreach ($validated['weekly'] as $schedule) {
            BarberWorkSchedule::updateOrCreate(
                [
                    'barber_id' => $barber->id,
                    'day_of_week' => $schedule['day_of_week'],
                ],
                [
                    'is_off' => $schedule['is_off'],
                    'start_time' => $schedule['is_off'] ? null : ($schedule['start_time'] ?? '09:00:00'),
                    'end_time' => $schedule['is_off'] ? null : ($schedule['end_time'] ?? '19:00:00'),
                ]
            );
        }

        return response()->json([
            'message' => 'Weekly schedule updated successfully.',
        ]);
    }

    public function upsertOverride(Request $request, Barber $barber): JsonResponse
    {
        $validated = $request->validate([
            'date' => ['required', 'date'],
            'is_off' => ['required', 'boolean'],
            'start_time' => ['nullable', 'date_format:H:i:s'],
            'end_time' => ['nullable', 'date_format:H:i:s'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $override = BarberScheduleOverride::updateOrCreate(
            [
                'barber_id' => $barber->id,
                'date' => $validated['date'],
            ],
            [
                'is_off' => $validated['is_off'],
                'start_time' => $validated['is_off'] ? null : ($validated['start_time'] ?? '09:00:00'),
                'end_time' => $validated['is_off'] ? null : ($validated['end_time'] ?? '19:00:00'),
                'note' => $validated['note'] ?? null,
            ]
        );

        return response()->json([
            'message' => 'Schedule override saved successfully.',
            'data' => $override,
        ]);
    }

    public function destroyOverride(BarberScheduleOverride $barberScheduleOverride): JsonResponse
    {
        $barberScheduleOverride->delete();

        return response()->json([], JsonResponse::HTTP_NO_CONTENT);
    }
}
