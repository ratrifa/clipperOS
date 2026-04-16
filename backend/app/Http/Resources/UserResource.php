<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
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
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'role' => $this->role,
            'is_active' => $this->is_active,
            'email_verified_at' => $this->email_verified_at,
            'customer' => $this->whenLoaded('customer', fn () => new CustomerResource($this->customer)),
            'barber' => $this->whenLoaded('barber', fn () => new BarberResource($this->barber)),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
