<?php

namespace Database\Seeders;

use App\Models\Coupon;
use Illuminate\Database\Seeder;

class CouponSeeder extends Seeder
{
    public function run(): void
    {
        Coupon::query()->updateOrCreate(
            ['code' => 'LAUNCH20'],
            [
                'name' => 'Promo Peluncuran 20%',
                'type' => 'percentage',
                'value' => 20,
                'minimum_total' => 0,
                'maximum_discount' => 2000000,
                'usage_limit' => null,
                'used_count' => 0,
                'starts_at' => null,
                'expires_at' => null,
                'is_active' => true,
            ],
        );
    }
}
