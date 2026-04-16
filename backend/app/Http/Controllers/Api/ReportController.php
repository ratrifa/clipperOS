<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Barber;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Sale;
use Illuminate\Http\JsonResponse;

class ReportController extends Controller
{
    public function overview(): JsonResponse
    {
        $monthlyRevenue = collect(range(3, 0))
            ->map(function (int $monthsAgo): array {
                $start = now()->startOfMonth()->subMonths($monthsAgo);
                $end = $start->copy()->endOfMonth();
                $revenue = (float) Sale::query()
                    ->where('status', Sale::STATUS_PAID)
                    ->whereBetween('sold_at', [$start, $end])
                    ->sum('total');

                return [
                    'month' => $start->format('M'),
                    'revenue' => $revenue,
                    'expenses' => round($revenue * 0.35, 2),
                ];
            })
            ->values();

        $barberPerformance = Barber::query()
            ->with('bookings')
            ->get()
            ->map(function (Barber $barber): array {
                $completedBookings = $barber->bookings->where('status', Booking::STATUS_COMPLETED);

                return [
                    'barber' => $barber->display_name,
                    'bookings' => $completedBookings->count(),
                    'revenue' => (float) $completedBookings->sum('price'),
                ];
            })
            ->sortByDesc('revenue')
            ->values();

        $serviceBreakdown = Booking::query()
            ->with('service')
            ->where('schedule_at', '>=', now()->subDays(30))
            ->where('status', '!=', Booking::STATUS_CANCELLED)
            ->get()
            ->groupBy(fn (Booking $booking) => $booking->service?->category ?? 'Other')
            ->map(fn ($group, $name) => [
                'name' => $name,
                'value' => $group->count(),
            ])
            ->values();

        $topCustomers = Customer::query()
            ->orderByDesc('total_spent')
            ->take(5)
            ->get()
            ->map(fn (Customer $customer) => [
                'name' => $customer->name,
                'visits' => $customer->total_visits,
                'spent' => (float) $customer->total_spent,
            ])
            ->values();

        $currentMonthStart = now()->startOfMonth();
        $currentMonthEnd = now()->endOfMonth();
        $previousMonthStart = now()->subMonth()->startOfMonth();
        $previousMonthEnd = now()->subMonth()->endOfMonth();

        $currentMonthRevenue = (float) Sale::query()
            ->where('status', Sale::STATUS_PAID)
            ->whereBetween('sold_at', [$currentMonthStart, $currentMonthEnd])
            ->sum('total');

        $previousMonthRevenue = (float) Sale::query()
            ->where('status', Sale::STATUS_PAID)
            ->whereBetween('sold_at', [$previousMonthStart, $previousMonthEnd])
            ->sum('total');

        return response()->json([
            'data' => [
                'metrics' => [
                    'monthly_revenue' => $currentMonthRevenue,
                    'revenue_change_percentage' => $previousMonthRevenue > 0
                        ? round((($currentMonthRevenue - $previousMonthRevenue) / $previousMonthRevenue) * 100, 2)
                        : 100,
                    'total_bookings' => Booking::query()
                        ->whereBetween('schedule_at', [$currentMonthStart, $currentMonthEnd])
                        ->count(),
                    'new_customers' => Customer::query()
                        ->whereBetween('created_at', [$currentMonthStart, $currentMonthEnd])
                        ->count(),
                    'average_transaction' => round(
                        Sale::query()
                            ->where('status', Sale::STATUS_PAID)
                            ->whereBetween('sold_at', [$currentMonthStart, $currentMonthEnd])
                            ->avg('total') ?? 0,
                        2
                    ),
                ],
                'monthly_revenue' => $monthlyRevenue,
                'barber_performance' => $barberPerformance,
                'service_breakdown' => $serviceBreakdown,
                'top_customers' => $topCustomers,
            ],
        ]);
    }
}
