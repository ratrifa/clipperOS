<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BarberCommission extends Model
{
    use HasFactory;

    public const MODE_PERCENT = 'percent';
    public const MODE_FIXED = 'fixed';

    /**
     * @var list<string>
     */
    protected $fillable = [
        'barber_id',
        'service_id',
        'mode',
        'value',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'value' => 'decimal:2',
        ];
    }

    public function barber(): BelongsTo
    {
        return $this->belongsTo(Barber::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }
}
