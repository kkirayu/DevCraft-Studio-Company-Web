<?php

use App\Models\Coupon;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use App\Models\Order;
use App\Models\Package;
use App\Models\User;

it('registers a customer and redirects to customer orders', function () {
    $response = $this->post('/daftar', [
        'name' => 'Pelanggan Baru',
        'email' => 'pelanggan@example.test',
        'password' => 'Rahasia#2026',
        'password_confirmation' => 'Rahasia#2026',
    ]);

    $response->assertRedirect('/pesanan-saya');

    $user = User::query()->where('email', 'pelanggan@example.test')->firstOrFail();
    expect($user->role->value)->toBe('customer');
    $this->assertAuthenticatedAs($user);
});

it('creates a cart order and stores lead, order, and order items', function () {
    $customer = User::factory()->create([
        'role' => 'customer',
        'is_active' => true,
        'email' => 'pembeli@example.test',
    ]);

    $package = Package::query()->create([
        'name' => 'Paket Uji',
        'slug' => 'paket-uji',
        'tagline' => 'Paket untuk pengujian',
        'status' => 'published',
        'price_amount' => 1500000,
        'price_label' => 'Rp 1.500.000',
        'billing_type' => 'one_time',
        'display_order' => 1,
    ]);

    $this->actingAs($customer)
        ->post('/keranjang/'.$package->slug)
        ->assertSessionHas('success');

    $response = $this->actingAs($customer)->post('/checkout', [
        'name' => 'Pembeli Uji',
        'email' => 'pembeli@example.test',
        'phone' => '081234567890',
        'organization' => 'Contoh Studio',
        'payment_method' => 'bank_transfer',
        'note' => 'Membutuhkan landing page.',
    ]);

    $order = Order::query()->with('items')->firstOrFail();

    $response->assertRedirectContains('/pesanan/status');
    expect($order->customer_email)->toBe('pembeli@example.test')
        ->and($order->status)->toBe('pending')
        ->and($order->payment_status)->toBe('pending')
        ->and($order->total)->toBe('1500000.00')
        ->and($order->items)->toHaveCount(1);

    $this->get('/pesanan/status?code='.$order->code.'&email='.$order->customer_email)
        ->assertOk();
});

it('only shows an order to its matching customer account', function () {
    $customer = User::factory()->create([
        'role' => 'customer',
        'is_active' => true,
        'email' => 'customer@example.test',
    ]);

    $order = Order::query()->create([
        'code' => 'DC-TEST1234',
        'user_id' => $customer->id,
        'customer_name' => 'Customer',
        'customer_email' => $customer->email,
        'status' => 'confirmed',
        'payment_status' => 'waiting_verification',
        'total' => 2500000,
    ]);

    $this->actingAs($customer)
        ->get('/pesanan-saya')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('site/orders'));

    $otherCustomer = User::factory()->create(['role' => 'customer', 'email' => 'other@example.test']);

    $this->actingAs($otherCustomer)
        ->get('/pesanan-saya')
        ->assertOk();

    expect($otherCustomer->orders()->count())->toBe(0);
});

it('lets guests use the cart but blocks checkout and order status routes', function () {
    $package = Package::query()->create([
        'name' => 'Paket Tamu',
        'slug' => 'paket-tamu',
        'status' => 'published',
        'price_amount' => 1000000,
        'billing_type' => 'one_time',
    ]);

    $this->post('/keranjang/'.$package->slug)
        ->assertSessionHas('success');

    $this->get('/keranjang')->assertOk();
    $this->post('/checkout', [])->assertRedirect('/login');
    $this->get('/pesanan/status')->assertRedirect('/login');
    $this->get('/pesanan-saya')->assertRedirect('/login');
});

it('applies a valid server-side coupon to the cart', function () {
    $package = Package::query()->create([
        'name' => 'Paket Kupon',
        'slug' => 'paket-kupon',
        'status' => 'published',
        'price_amount' => 1000000,
        'billing_type' => 'one_time',
    ]);

    Coupon::query()->create([
        'code' => 'HEMAT10',
        'name' => 'Hematan 10 persen',
        'type' => 'percentage',
        'value' => 10,
        'minimum_total' => 500000,
        'is_active' => true,
    ]);

    $this->post('/keranjang/'.$package->slug);
    $this->post('/keranjang/coupon', ['code' => 'HEMAT10'])
        ->assertSessionHas('success');

    $this->get('/keranjang')
        ->assertInertia(fn ($page) => $page
            ->where('discount', 100000)
            ->where('total', 900000));
});

it('does not expose coupon codes on the public package page', function () {
    $package = Package::query()->create([
        'name' => 'Paket Rahasia',
        'slug' => 'paket-rahasia',
        'status' => 'published',
        'price_amount' => 1000000,
        'billing_type' => 'one_time',
    ]);

    Coupon::query()->create([
        'code' => 'RAHASIA20',
        'name' => 'Kupon rahasia',
        'type' => 'percentage',
        'value' => 20,
        'minimum_total' => 0,
        'is_active' => true,
    ]);

    $this->get('/paket/'.$package->slug)
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->missing('package.discount_code'));

});

it('shows discount badges but never coupon codes publicly', function () {
    Coupon::query()->updateOrCreate(
        ['code' => 'BADGE20'],
        [
            'name' => 'Promo badge',
            'type' => 'percentage',
            'value' => 20,
            'minimum_total' => 0,
            'is_active' => true,
        ],
    );

    $package = Package::query()->create([
        'name' => 'Paket Badge',
        'slug' => 'paket-badge',
        'status' => 'published',
        'price_amount' => 1000000,
        'billing_type' => 'one_time',
    ]);

    $this->get('/paket/'.$package->slug)
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('package.discount_label', '-20%')
            ->missing('package.discount_code'));
});

it('uses the same coupon across the whole multi-package cart', function () {
    $packageA = Package::query()->create([
        'name' => 'Paket A', 'slug' => 'paket-a', 'status' => 'published',
        'price_amount' => 1000000, 'billing_type' => 'one_time',
    ]);
    $packageB = Package::query()->create([
        'name' => 'Paket B', 'slug' => 'paket-b', 'status' => 'published',
        'price_amount' => 500000, 'billing_type' => 'one_time',
    ]);

    Coupon::query()->create([
        'code' => 'SAMA20', 'name' => 'Diskon semua paket', 'type' => 'percentage',
        'value' => 20, 'minimum_total' => 0, 'is_active' => true,
    ]);

    $this->post('/keranjang/'.$packageA->slug);
    $this->post('/keranjang/'.$packageB->slug);
    $this->post('/keranjang/coupon', ['code' => 'SAMA20']);

    $this->get('/keranjang')
        ->assertInertia(fn ($page) => $page
            ->where('subtotal', 1500000)
            ->where('discount', 300000)
            ->where('total', 1200000));
});

it('uploads payment proof and lets admin verify it', function () {
    Storage::fake('local');

    $customer = User::factory()->create([
        'role' => 'customer',
        'is_active' => true,
        'email' => 'bayar@example.test',
    ]);

    $order = Order::query()->create([
        'code' => 'DC-BAYAR123',
        'user_id' => $customer->id,
        'customer_name' => 'Pembayar',
        'customer_email' => $customer->email,
        'payment_method' => 'bank_transfer',
        'status' => 'confirmed',
        'payment_status' => 'pending',
        'total' => 1000000,
    ]);

    $this->actingAs($customer)
        ->post('/pesanan/'.$order->id.'/bukti-bayar', [
            'payment_reference' => 'BCA-123456',
            'proof' => UploadedFile::fake()->image('bukti.jpg'),
        ])
        ->assertSessionHas('success');

    $order->refresh();
    expect($order->payment_status)->toBe('waiting_verification')
        ->and($order->payment_reference)->toBe('BCA-123456')
        ->and($order->paymentProofs()->count())->toBe(1);

    $admin = adminUser();
    $this->actingAs($admin)
        ->patch('/admin/orders/'.$order->id, [
            'status' => 'in_progress',
            'payment_status' => 'paid',
            'admin_note' => 'Bukti diterima',
        ])
        ->assertSessionHas('success');

    $order->refresh();
    expect($order->payment_status)->toBe('paid')
        ->and($order->payment_verified_at)->not->toBeNull()
        ->and($order->paymentProofs()->latest()->first()->status)->toBe('accepted');
});

it('blocks admin accounts from customer cart and order pages', function () {
    $admin = adminUser();

    $this->actingAs($admin)->get('/keranjang')->assertOk();
    $this->actingAs($admin)->get('/pesanan/status')->assertForbidden();
    $this->actingAs($admin)->get('/pesanan-saya')->assertForbidden();
});
