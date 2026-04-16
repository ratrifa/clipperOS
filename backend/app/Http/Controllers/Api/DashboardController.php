<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\BookingResource;
use App\Http\Resources\CustomerResource;
use App\Http\Resources\PromotionResource;
use App\Http\Resources\SaleResource;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Promotion;
use App\Models\Product;
use App\Models\Sale;
use App\Models\Service;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        $today = now()->toDateString();

        $todaysRevenue = (float) Sale::query()
            ->where('status', Sale::STATUS_PAID)
            ->whereDate('sold_at', $today)
            ->sum('total');

        $todaysBookings = Booking::query()
            ->with(['customer.user', 'barber.user', 'service'])
            ->whereDate('schedule_at', $today)
            ->orderBy('schedule_at')
            ->get();

        $weeklyRevenue = collect(range(6, 0))
            ->map(function (int $daysAgo): array {
                $date = now()->subDays($daysAgo);

                return [
                    'day' => $date->format('D'),
                    'date' => $date->toDateString(),
                    'revenue' => (float) Sale::query()
                        ->where('status', Sale::STATUS_PAID)
                        ->whereDate('sold_at', $date)
                        ->sum('total'),
                ];
            })
            ->values();

        $popularServices = Booking::query()
            ->with('service')
            ->whereIn('status', [
                Booking::STATUS_CONFIRMED,
                Booking::STATUS_IN_PROGRESS,
                Booking::STATUS_COMPLETED,
            ])
            ->where('schedule_at', '>=', now()->subDays(30))
            ->get()
            ->groupBy(fn (Booking $booking) => $booking->service?->name ?? 'Unknown')
            ->map(fn ($group, $name) => [
                'service' => $name,
                'count' => $group->count(),
            ])
            ->sortByDesc('count')
            ->take(4)
            ->values();

        $lowStockItems = Product::query()
            ->orderBy('stock')
            ->get()
            ->filter(fn (Product $product): bool => $product->isLowStock())
            ->take(5)
            ->values()
            ->map(fn (Product $product) => [
                'id' => $product->id,
                'name' => $product->name,
                'stock' => $product->stock,
                'threshold' => $product->min_stock,
            ]);

        return response()->json([
            'data' => [
                'metrics' => [
                    'todays_revenue' => $todaysRevenue,
                    'todays_bookings' => $todaysBookings->count(),
                    'remaining_bookings' => $todaysBookings
                        ->whereIn('status', [Booking::STATUS_PENDING, Booking::STATUS_CONFIRMED, Booking::STATUS_IN_PROGRESS])
                        ->count(),
                    'total_customers' => Customer::query()->count(),
                    'average_service_time' => (int) round(Service::query()->avg('duration_minutes') ?? 0),
                ],
                'weekly_revenue' => $weeklyRevenue,
                'popular_services' => $popularServices,
                'todays_schedule' => BookingResource::collection($todaysBookings),
                'low_stock_items' => $lowStockItems,
            ],
        ]);
    }

    public function member(Request $request): JsonResponse
    {
        $customer = $request->user()->customer;
        $availablePromotions = collect();

        if ($customer) {
            $availablePromotions = Promotion::query()
                ->active()
                ->when($customer->user_id !== null, function ($query) use ($customer): void {
                    $query->whereDoesntHave('sales', function ($saleQuery) use ($customer): void {
                        $saleQuery->where('customer_id', $customer->id)
                            ->where('status', Sale::STATUS_PAID);
                    });
                })
                ->orderByDesc('starts_at')
                ->take(8)
                ->get();
        }

        return response()->json([
            'data' => [
                'profile' => $customer ? new CustomerResource($customer) : null,
                'upcoming_bookings' => BookingResource::collection(
                    Booking::query()
                        ->with(['barber.user', 'service', 'customer.user'])
                        ->where('customer_id', $customer?->id ?? 0)
                        ->where('schedule_at', '>=', now())
                        ->orderBy('schedule_at')
                        ->take(5)
                        ->get()
                ),
                'recent_sales' => SaleResource::collection(
                    Sale::query()
                        ->with(['items', 'promotion', 'barber.user', 'customer.user'])
                        ->where('customer_id', $customer?->id ?? 0)
                        ->latest('sold_at')
                        ->take(5)
                        ->get()
                ),
                'available_promotions' => PromotionResource::collection($availablePromotions),
            ],
        ]);
    }

    public function barber(Request $request): JsonResponse
    {
        $barber = $request->user()->barber;

        $todaysBookings = Booking::query()
            ->with(['customer.user', 'service'])
            ->where('barber_id', $barber?->id ?? 0)
            ->whereDate('schedule_at', now())
            ->orderBy('schedule_at')
            ->get();

        $thisWeekBookings = Booking::query()
            ->with(['customer.user', 'service'])
            ->where('barber_id', $barber?->id ?? 0)
            ->whereBetween('schedule_at', [now()->startOfWeek(), now()->endOfWeek()])
            ->orderBy('schedule_at')
            ->get();

        return response()->json([
            'data' => [
                'barber' => $barber ? [
                    'id' => $barber->id,
                    'display_name' => $barber->display_name,
                    'rating' => (float) $barber->rating,
                    'total_bookings' => $barber->total_bookings,
                ] : null,
                'metrics' => [
                    'today' => $todaysBookings->count(),
                    'this_week' => $thisWeekBookings->count(),
                    'minutes_scheduled' => $thisWeekBookings->sum(
                        fn (Booking $booking) => $booking->schedule_at->diffInMinutes($booking->end_at)
                    ),
                ],
                'todays_bookings' => BookingResource::collection($todaysBookings),
                'this_week_schedule' => BookingResource::collection($thisWeekBookings),
            ],
        ]);
    }
}
