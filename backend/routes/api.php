<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BarberCommissionController;
use App\Http\Controllers\Api\BarberController;
use App\Http\Controllers\Api\BarberLeaveRequestController;
use App\Http\Controllers\Api\BarberReviewController;
use App\Http\Controllers\Api\BarberScheduleController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\EmailVerificationNotificationController;
use App\Http\Controllers\Api\NewPasswordController;
use App\Http\Controllers\Api\PasswordResetLinkController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\PromotionController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SaleController;
use App\Http\Controllers\Api\ServiceController;
use App\Http\Controllers\Api\VerifyEmailController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json([
    'message' => 'Barbershop API is running.',
    'timestamp' => now(),
]));

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::post('/forgot-password', [PasswordResetLinkController::class, 'store']);
Route::post('/reset-password', [NewPasswordController::class, 'store']);

Route::get('/barbers', [BarberController::class, 'index']);
Route::get('/barbers/{barber}', [BarberController::class, 'show']);
Route::get('/services', [ServiceController::class, 'index']);
Route::get('/services/{service}', [ServiceController::class, 'show']);
Route::get('/promotions', [PromotionController::class, 'index']);
Route::get('/promotions/validate', [PromotionController::class, 'validateCode']);
Route::get('/promotions/{promotion}', [PromotionController::class, 'show']);
Route::get('/bookings/availability', [BookingController::class, 'availability']);
Route::post('/bookings', [BookingController::class, 'store']);

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/me', [AuthController::class, 'me']);
    Route::match(['put', 'patch'], '/me', [AuthController::class, 'updateProfile']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/email/verification-notification', [EmailVerificationNotificationController::class, 'store'])
        ->middleware('throttle:6,1');
    Route::get('/email/verify/{id}/{hash}', VerifyEmailController::class)
        ->middleware('signed')
        ->name('verification.verify');

    Route::get('/bookings', [BookingController::class, 'index']);
    Route::get('/bookings/{booking}', [BookingController::class, 'show']);
    Route::match(['put', 'patch'], '/bookings/{booking}', [BookingController::class, 'update']);

    Route::get('/sales', [SaleController::class, 'index']);
    Route::get('/sales/{sale}', [SaleController::class, 'show']);

    Route::get('/member/dashboard', [DashboardController::class, 'member'])->middleware('role:customer');
    Route::get('/barber/dashboard', [DashboardController::class, 'barber'])->middleware('role:barber');

    Route::middleware('role:barber')->group(function (): void {
        Route::get('/barber/leave-requests', [BarberLeaveRequestController::class, 'indexForBarber']);
        Route::post('/barber/leave-requests', [BarberLeaveRequestController::class, 'storeForBarber']);
        Route::delete('/barber/leave-requests/{barberLeaveRequest}', [BarberLeaveRequestController::class, 'destroyForBarber']);

        Route::get('/barber/commissions', [BarberCommissionController::class, 'current']);
    });

    Route::middleware('role:admin')->group(function (): void {
        Route::get('/dashboard', [DashboardController::class, 'index']);
        Route::get('/reports/overview', [ReportController::class, 'overview']);

        Route::apiResource('customers', CustomerController::class);
        Route::post('/barbers', [BarberController::class, 'store']);
        Route::match(['put', 'patch'], '/barbers/{barber}', [BarberController::class, 'update']);
        Route::delete('/barbers/{barber}', [BarberController::class, 'destroy']);

        Route::get('/barber-leave-requests', [BarberLeaveRequestController::class, 'index']);
        Route::post('/barber-leave-requests', [BarberLeaveRequestController::class, 'store']);
        Route::match(['put', 'patch'], '/barber-leave-requests/{barberLeaveRequest}', [BarberLeaveRequestController::class, 'update']);
        Route::delete('/barber-leave-requests/{barberLeaveRequest}', [BarberLeaveRequestController::class, 'destroy']);

        Route::get('/barber-schedules', [BarberScheduleController::class, 'show']);
        Route::put('/barbers/{barber}/work-schedules', [BarberScheduleController::class, 'upsertWeekly']);
        Route::post('/barbers/{barber}/schedule-overrides', [BarberScheduleController::class, 'upsertOverride']);
        Route::delete('/barber-schedule-overrides/{barberScheduleOverride}', [BarberScheduleController::class, 'destroyOverride']);

        Route::get('/barber-reviews', [BarberReviewController::class, 'index']);
        Route::post('/barber-reviews', [BarberReviewController::class, 'store']);

        Route::get('/barbers/{barber}/commissions', [BarberCommissionController::class, 'index']);
        Route::put('/barbers/{barber}/commissions', [BarberCommissionController::class, 'upsert']);

        Route::post('/services', [ServiceController::class, 'store']);
        Route::match(['put', 'patch'], '/services/{service}', [ServiceController::class, 'update']);
        Route::delete('/services/{service}', [ServiceController::class, 'destroy']);

        Route::apiResource('products', ProductController::class);

        Route::post('/promotions', [PromotionController::class, 'store']);
        Route::match(['put', 'patch'], '/promotions/{promotion}', [PromotionController::class, 'update']);
        Route::delete('/promotions/{promotion}', [PromotionController::class, 'destroy']);

        Route::post('/sales', [SaleController::class, 'store']);
        Route::match(['put', 'patch'], '/sales/{sale}', [SaleController::class, 'update']);
        Route::delete('/sales/{sale}', [SaleController::class, 'destroy']);

        Route::delete('/bookings/{booking}', [BookingController::class, 'destroy']);
    });
});
