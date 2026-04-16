<?php

namespace App\Models;

use Database\Factories\BarberFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Barber extends Model
{
    /** @use HasFactory<BarberFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'user_id',
        'code',
        'display_name',
        'phone',
        'rating',
        'total_bookings',
        'is_available',
        'bio',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'rating' => 'decimal:2',
            'is_available' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Barber $barber): void {
            if (blank($barber->code)) {
                $barber->code = sprintf('BAR%05d', ((int) static::max('id')) + 1);
            }
        });
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function sales(): HasMany
    {
        return $this->hasMany(Sale::class);
    }

    public function leaveRequests(): HasMany
    {
        return $this->hasMany(BarberLeaveRequest::class);
    }

    public function workSchedules(): HasMany
    {
        return $this->hasMany(BarberWorkSchedule::class);
    }

    public function scheduleOverrides(): HasMany
    {
        return $this->hasMany(BarberScheduleOverride::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(BarberReview::class);
    }

    public function commissions(): HasMany
    {
        return $this->hasMany(BarberCommission::class);
    }

    public function refreshMetrics(): void
    {
        $this->forceFill([
            'total_bookings' => $this->bookings()
                ->whereIn('status', [Booking::STATUS_CONFIRMED, Booking::STATUS_COMPLETED, Booking::STATUS_IN_PROGRESS])
                ->count(),
        ])->save();
    }
}
