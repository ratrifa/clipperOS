<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BookingResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'booking_number' => $this->booking_number,
            'status' => $this->status,
            'schedule_at' => $this->schedule_at,
            'end_at' => $this->end_at,
            'price' => (float) $this->price,
            'source' => $this->source,
            'notes' => $this->notes,
            'customer' => $this->whenLoaded('customer', fn () => new CustomerResource($this->customer)),
            'barber' => $this->whenLoaded('barber', fn () => new BarberResource($this->barber)),
            'service' => $this->whenLoaded('service', fn () => new ServiceResource($this->service)),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
