<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Barber;
use App\Models\BarberCommission;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class BarberCommissionController extends Controller
{
    public function current(Request $request): JsonResponse
    {
        $barber = $request->user()?->barber;

        if (! $barber) {
            return response()->json([
                'message' => 'Barber profile not found for the authenticated user.',
            ], Response::HTTP_FORBIDDEN);
        }

        $rows = $barber->commissions()
            ->with('service')
            ->orderBy('service_id')
            ->get();

        return response()->json([
            'data' => $rows,
        ]);
    }

    public function index(Barber $barber): JsonResponse
    {
        $rows = $barber->commissions()
            ->with('service')
            ->orderBy('service_id')
            ->get();

        return response()->json([
            'data' => $rows,
        ]);
    }

    public function upsert(Request $request, Barber $barber): JsonResponse
    {
        $validated = $request->validate([
            'rules' => ['required', 'array', 'min:1'],
            'rules.*.service_id' => ['required', 'exists:services,id'],
            'rules.*.mode' => ['required', Rule::in([
                BarberCommission::MODE_PERCENT,
                BarberCommission::MODE_FIXED,
            ])],
            'rules.*.value' => ['required', 'numeric', 'min:0'],
        ]);

        DB::transaction(function () use ($barber, $validated): void {
            $serviceIds = collect($validated['rules'])
                ->pluck('service_id')
                ->map(fn ($value): int => (int) $value)
                ->all();

            $barber->commissions()
                ->whereNotIn('service_id', $serviceIds)
                ->delete();

            foreach ($validated['rules'] as $rule) {
                BarberCommission::updateOrCreate(
                    [
                        'barber_id' => $barber->id,
                        'service_id' => $rule['service_id'],
                    ],
                    [
                        'mode' => $rule['mode'],
                        'value' => $rule['value'],
                    ]
                );
            }
        });

        return response()->json([
            'message' => 'Commission rules updated successfully.',
            'data' => $barber->commissions()->with('service')->orderBy('service_id')->get(),
        ]);
    }
}
