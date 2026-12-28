<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class CouponController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/coupons/index', [
            'coupons' => Coupon::query()->latest()->get()->map(fn (Coupon $coupon) => [
                'id' => $coupon->id,
                'code' => $coupon->code,
                'name' => $coupon->name,
                'type' => $coupon->type,
                'value' => (float) $coupon->value,
                'minimum_total' => (float) $coupon->minimum_total,
                'maximum_discount' => $coupon->maximum_discount ? (float) $coupon->maximum_discount : null,
                'usage_limit' => $coupon->usage_limit,
                'used_count' => $coupon->used_count,
                'starts_at' => $coupon->starts_at?->toDateTimeString(),
                'expires_at' => $coupon->expires_at?->toDateTimeString(),
                'is_active' => $coupon->is_active,
            ])->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate($this->rules());
        $validated['code'] = Str::upper(trim($validated['code']));

        Coupon::query()->create($validated);

        return back()->with('success', 'Kupon diskon dibuat.');
    }

    public function update(Request $request, Coupon $coupon): RedirectResponse
    {
        $validated = $request->validate($this->rules($coupon->id));
        $validated['code'] = Str::upper(trim($validated['code']));

        $coupon->update($validated);

        return back()->with('success', 'Kupon diskon diperbarui.');
    }

    public function destroy(Coupon $coupon): RedirectResponse
    {
        $coupon->delete();

        return back()->with('success', 'Kupon diskon dihapus.');
    }

    private function rules(?int $couponId = null): array
    {
        $codeRule = \Illuminate\Validation\Rule::unique('coupons', 'code');
        if ($couponId) {
            $codeRule->ignore($couponId);
        }

        return [
            'code' => ['required', 'string', 'max:40', $codeRule],
            'name' => ['required', 'string', 'max:120'],
            'type' => ['required', 'in:percentage,fixed'],
            'value' => ['required', 'numeric', 'min:0.01'],
            'minimum_total' => ['required', 'numeric', 'min:0'],
            'maximum_discount' => ['nullable', 'numeric', 'min:0'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'starts_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date'],
            'is_active' => ['required', 'boolean'],
        ];
    }
}
