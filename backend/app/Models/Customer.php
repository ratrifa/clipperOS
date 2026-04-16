<?php

namespace App\Models;

use Database\Factories\CustomerFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Customer extends Model
{
    /** @use HasFactory<CustomerFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'user_id',
        'code',
        'name',
        'email',
        'phone',
        'total_visits',
        'total_spent',
        'loyalty_points',
        'member_since',
        'is_verified',
        'notes',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'member_since' => 'date',
            'is_verified' => 'boolean',
            'total_spent' => 'decimal:2',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Customer $customer): void {
            if (blank($customer->code)) {
                $customer->code = sprintf('CUS%05d', ((int) static::max('id')) + 1);
            }

            if (blank($customer->member_since)) {
                $customer->member_since = now()->toDateString();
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

    public function refreshMetrics(): void
    {
        $completedBookings = $this->bookings()
            ->where('status', Booking::STATUS_COMPLETED)
            ->count();

        $paidSales = $this->sales()
            ->where('status', Sale::STATUS_PAID)
            ->get(['total']);

        $this->forceFill([
            'total_visits' => $completedBookings,
            'total_spent' => (float) $paidSales->sum('total'),
            'loyalty_points' => (int) round($paidSales->sum('total') * 10),
            'member_since' => $this->member_since ?? now()->toDateString(),
            'is_verified' => $this->is_verified || filled($this->email),
            'email' => $this->email ?: $this->user?->email,
            'name' => $this->name ?: $this->user?->name,
            'phone' => $this->phone ?: $this->user?->phone,
        ])->save();
    }
}
