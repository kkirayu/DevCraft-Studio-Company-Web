<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    protected $fillable = [
        'code', 'name', 'type', 'value', 'minimum_total', 'maximum_discount',
        'usage_limit', 'used_count', 'starts_at', 'expires_at', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'value' => 'decimal:2',
            'minimum_total' => 'decimal:2',
            'maximum_discount' => 'decimal:2',
            'usage_limit' => 'integer',
            'used_count' => 'integer',
            'starts_at' => 'datetime',
            'expires_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    public function discountFor(float $subtotal): float
    {
        if (! $this->is_active || $subtotal < (float) $this->minimum_total) {
            return 0;
        }

        if ($this->starts_at && now()->lt($this->starts_at)) {
            return 0;
        }

        if ($this->expires_at && now()->gt($this->expires_at)) {
            return 0;
        }

        if ($this->usage_limit !== null && $this->used_count >= $this->usage_limit) {
            return 0;
        }

        $discount = $this->type === 'percentage'
            ? $subtotal * ((float) $this->value / 100)
            : (float) $this->value;

        if ($this->maximum_discount !== null) {
            $discount = min($discount, (float) $this->maximum_discount);
        }

        return round(min($discount, $subtotal), 2);
    }
}
