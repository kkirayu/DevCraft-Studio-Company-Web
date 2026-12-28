<?php

namespace App\Http\Controllers\Site;

use App\Http\Controllers\Controller;
use App\Models\Lead;
use App\Models\Order;
use App\Models\Package;
use App\Models\Coupon;
use App\Models\User;
use App\Services\LeadNotifier;
use App\Support\Settings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class CartController extends Controller
{
    public function index(Request $request): Response
    {
        $customer = $request->user()?->role->value === 'customer' ? $request->user() : null;

        $subtotal = $this->cartTotal($request);
        $discount = $this->cartDiscount($request, $subtotal);

        return Inertia::render('site/cart', [
            'items' => $this->cartItems($request),
            'subtotal' => $subtotal,
            'discount' => $discount,
            'total' => max(0, $subtotal - $discount),
            'couponCode' => (string) $request->session()->get('cart_coupon', ''),
            'canCheckout' => $request->user()?->role->value === 'customer',
            'customer' => $customer ? [
                'name' => $customer->name,
                'email' => $customer->email,
            ] : null,
        ]);
    }

    public function add(Request $request, Package $package): RedirectResponse
    {
        abort_unless($package->status->value === 'published', 404);

        $cart = $request->session()->get('cart', []);
        $cart[$package->slug] = ($cart[$package->slug] ?? 0) + 1;
        $request->session()->put('cart', $cart);

        return back()->with('success', $package->name.' ditambahkan ke keranjang.');
    }

    public function update(Request $request, Package $package): RedirectResponse
    {
        $quantity = max(0, min(10, (int) $request->input('quantity', 1)));
        $cart = $request->session()->get('cart', []);

        if ($quantity === 0) {
            unset($cart[$package->slug]);
        } else {
            $cart[$package->slug] = $quantity;
        }

        $request->session()->put('cart', $cart);

        return back();
    }

    public function remove(Request $request, Package $package): RedirectResponse
    {
        $cart = $request->session()->get('cart', []);
        unset($cart[$package->slug]);
        $request->session()->put('cart', $cart);

        return back()->with('success', 'Paket dihapus dari keranjang.');
    }

    public function checkout(Request $request): RedirectResponse
    {
        $this->authorizeCustomer($request);
        $items = $this->cartItems($request);

        if (count($items) === 0) {
            return back()->with('error', 'Keranjang masih kosong.');
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:180'],
            'phone' => ['nullable', 'string', 'max:40'],
            'organization' => ['nullable', 'string', 'max:160'],
            'payment_method' => ['required', 'in:bank_transfer,qris,invoice'],
            'note' => ['nullable', 'string', 'max:2000'],
        ]);

        $subtotal = $this->cartTotal($request);
        $discount = $this->cartDiscount($request, $subtotal);
        $total = max(0, $subtotal - $discount);

        $lead = Lead::query()->create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'organization' => $validated['organization'] ?? null,
            'service_type' => 'Pemesanan paket',
            'message' => $validated['note'] ?: 'Pemesanan dibuat melalui keranjang.',
            'source_type' => 'checkout',
            'preferred_contact' => 'email',
            'status' => 'new',
            'privacy_consent_at' => now(),
            'ip_hash' => hash('sha256', ($request->ip() ?? 'unknown').config('app.key')),
        ]);

        do {
            $code = 'DC-'.Str::upper(Str::random(8));
        } while (Order::query()->where('code', $code)->exists());

        $customer = User::query()->whereRaw('LOWER(email) = ?', [Str::lower($validated['email'])])->where('role', 'customer')->first();

        $order = Order::query()->create([
            'code' => $code,
            'lead_id' => $lead->id,
            'user_id' => $customer?->id,
            'customer_name' => $validated['name'],
            'customer_email' => $validated['email'],
            'customer_phone' => $validated['phone'] ?? null,
            'organization' => $validated['organization'] ?? null,
            'status' => 'pending',
            'payment_status' => 'pending',
            'payment_method' => $validated['payment_method'],
            'subtotal' => $subtotal,
            'discount' => $discount,
            'total' => $total,
            'customer_note' => $validated['note'] ?? null,
        ]);

        foreach ($items as $item) {
            $order->items()->create([
                'package_id' => $item['id'],
                'name' => $item['name'],
                'slug' => $item['slug'],
                'quantity' => $item['quantity'],
                'unit_price' => $item['price'],
                'total' => $item['line_total'],
            ]);
        }

        $couponCode = (string) $request->session()->pull('cart_coupon', '');
        if ($couponCode !== '') {
            Coupon::query()->whereRaw('LOWER(code) = ?', [Str::lower($couponCode)])->increment('used_count');
        }

        $request->session()->forget('cart');
        LeadNotifier::queue($lead);

        return redirect()->route('pesanan.status', ['code' => $code, 'email' => $validated['email']])
            ->with('success', 'Pesanan berhasil dibuat. Simpan kode pesanan untuk melacak status.');
    }

    public function myOrders(Request $request): Response
    {
        $this->authorizeCustomer($request);

        $orders = $request->user()->orders()->with(['items', 'paymentProofs'])->latest()->get();

        return Inertia::render('site/orders', [
            'orders' => $orders->map(fn (Order $order) => [
                'id' => $order->id,
                'code' => $order->code,
                'status' => $order->status,
                'status_label' => $order->statusLabel(),
                'payment_status' => $order->payment_status,
                'payment_status_label' => $order->paymentStatusLabel(),
                'total' => (float) $order->total,
                'payment_method' => $order->payment_method,
                'payment_reference' => $order->payment_reference,
                'payment_submitted_at' => $order->payment_submitted_at?->toIso8601String(),
                'proofs' => $order->paymentProofs->map(fn ($proof) => [
                    'id' => $proof->id,
                    'name' => $proof->original_name,
                    'status' => $proof->status,
                    'size' => $proof->humanSize(),
                    'download_url' => route('pesanan.proof.download', [$order, $proof]),
                ])->all(),
                'payment_instructions' => [
                    'bank_name' => Settings::get('payment_bank_name'),
                    'bank_account_name' => Settings::get('payment_bank_account_name'),
                    'bank_account_number' => Settings::get('payment_bank_account_number'),
                    'qris_image' => Settings::get('payment_qris_image'),
                    'qris_note' => Settings::get('payment_qris_note'),
                    'invoice_note' => Settings::get('payment_invoice_note'),
                    'manual_note' => Settings::get('payment_manual_note'),
                ],
                'created_at' => $order->created_at?->toIso8601String(),
                'items' => $order->items->map(fn ($item) => ['name' => $item->name, 'quantity' => $item->quantity])->all(),
            ])->all(),
        ]);
    }

    public function tracking(Request $request): Response
    {
        $this->authorizeCustomer($request);
        $code = trim((string) $request->query('code', ''));
        $email = trim((string) $request->query('email', ''));
        $order = null;

        if ($code !== '' && $email !== '') {
            $order = Order::query()
                ->with('items')
                ->where('code', $code)
                ->whereRaw('LOWER(customer_email) = ?', [Str::lower($email)])
                ->first();
        }

        return Inertia::render('site/order-tracking', [
            'lookup' => ['code' => $code, 'email' => $email],
            'order' => $order ? $this->orderPayload($order) : null,
            'statusOptions' => Order::STATUSES,
            'paymentOptions' => Order::PAYMENT_STATUSES,
        ]);
    }

    public function applyCoupon(Request $request): RedirectResponse
    {
        $code = Str::upper(trim((string) $request->validate(['code' => ['required', 'string', 'max:40']])['code']));
        $subtotal = $this->cartTotal($request);
        $coupon = Coupon::query()->whereRaw('UPPER(code) = ?', [$code])->first();

        if (! $coupon || $coupon->discountFor($subtotal) <= 0) {
            return back()->with('error', 'Kode diskon tidak berlaku untuk pesanan ini.');
        }

        $request->session()->put('cart_coupon', $coupon->code);

        return back()->with('success', 'Diskon '.$coupon->code.' berhasil digunakan.');
    }

    public function removeCoupon(Request $request): RedirectResponse
    {
        $request->session()->forget('cart_coupon');

        return back()->with('success', 'Diskon dihapus dari keranjang.');
    }

    private function cartDiscount(Request $request, float $subtotal): float
    {
        $code = (string) $request->session()->get('cart_coupon', '');
        if ($code === '') {
            return 0;
        }

        $coupon = Coupon::query()->whereRaw('LOWER(code) = ?', [Str::lower($code)])->first();

        return $coupon ? $coupon->discountFor($subtotal) : 0;
    }

    private function authorizeCustomer(Request $request): void
    {
        abort_unless($request->user()?->role->value === 'customer', 403);
    }

    private function cartItems(Request $request): array
    {
        $cart = (array) $request->session()->get('cart', []);
        if (count($cart) === 0) {
            return [];
        }

        $packages = Package::query()->published()->whereIn('slug', array_keys($cart))->get()->keyBy('slug');

        return collect($cart)->map(function ($quantity, $slug) use ($packages) {
            $package = $packages->get($slug);
            if (! $package) {
                return null;
            }

            $quantity = max(1, min(10, (int) $quantity));
            $price = (float) ($package->price_amount ?? 0);

            return [
                'id' => $package->id,
                'name' => $package->name,
                'slug' => $package->slug,
                'quantity' => $quantity,
                'price' => $price,
                'price_label' => $package->priceDisplay(),
                'line_total' => $price * $quantity,
                'url' => '/paket/'.$package->slug,
            ];
        })->filter()->values()->all();
    }

    private function cartTotal(Request $request): float
    {
        return (float) collect($this->cartItems($request))->sum('line_total');
    }

    private function orderPayload(Order $order): array
    {
        return [
            'code' => $order->code,
            'customer_name' => $order->customer_name,
            'status' => $order->status,
            'status_label' => $order->statusLabel(),
            'payment_status' => $order->payment_status,
            'payment_status_label' => $order->paymentStatusLabel(),
            'payment_method' => $order->payment_method,
            'total' => (float) $order->total,
            'created_at' => $order->created_at?->toIso8601String(),
            'paid_at' => $order->paid_at?->toIso8601String(),
            'items' => $order->items->map(fn ($item) => [
                'name' => $item->name,
                'quantity' => $item->quantity,
                'unit_price' => (float) $item->unit_price,
                'total' => (float) $item->total,
            ])->all(),
        ];
    }
}
