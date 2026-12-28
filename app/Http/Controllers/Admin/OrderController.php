<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class OrderController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = [
            'q' => trim((string) $request->query('q', '')),
            'status' => (string) $request->query('status', ''),
            'payment_status' => (string) $request->query('payment_status', ''),
        ];

        $orders = Order::query()
            ->with(['items', 'paymentProofs'])
            ->when($filters['q'] !== '', function ($query) use ($filters) {
                $term = '%'.$filters['q'].'%';
                $query->where(function ($builder) use ($term) {
                    $builder->where('code', 'like', $term)
                        ->orWhere('customer_name', 'like', $term)
                        ->orWhere('customer_email', 'like', $term)
                        ->orWhere('organization', 'like', $term);
                });
            })
            ->when($filters['status'] !== '', fn ($query) => $query->where('status', $filters['status']))
            ->when($filters['payment_status'] !== '', fn ($query) => $query->where('payment_status', $filters['payment_status']))
            ->latest()
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('admin/orders/index', [
            'orders' => [
                'data' => $orders->getCollection()->map(fn (Order $order) => [
                    'id' => $order->id,
                    'code' => $order->code,
                    'customer_name' => $order->customer_name,
                    'customer_email' => $order->customer_email,
                    'status' => $order->status,
                    'status_label' => $order->statusLabel(),
                    'payment_status' => $order->payment_status,
                    'payment_status_label' => $order->paymentStatusLabel(),
                    'total' => (float) $order->total,
                    'created_at' => $order->created_at?->toIso8601String(),
                    'item_count' => $order->items->sum('quantity'),
                    'payment_reference' => $order->payment_reference,
                    'payment_submitted_at' => $order->payment_submitted_at?->toIso8601String(),
                    'proofs' => $order->paymentProofs->map(fn ($proof) => [
                        'id' => $proof->id,
                        'name' => $proof->original_name,
                        'size' => $proof->humanSize(),
                        'status' => $proof->status,
                        'mime_type' => $proof->mime_type,
                        'download_url' => route('admin.orders.proofs.download', [$order, $proof]),
                        'preview_url' => route('admin.orders.proofs.preview', [$order, $proof]),
                        'created_at' => $proof->created_at?->toIso8601String(),
                    ])->all(),
                ])->all(),
                'meta' => [
                    'current_page' => $orders->currentPage(),
                    'last_page' => $orders->lastPage(),
                    'total' => $orders->total(),
                ],
            ],
            'filters' => $filters,
            'statuses' => Order::STATUSES,
            'paymentStatuses' => Order::PAYMENT_STATUSES,
        ]);
    }

    public function update(Request $request, Order $order): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:pending,confirmed,in_progress,review,completed,cancelled'],
            'payment_status' => ['required', 'string', 'in:pending,waiting_verification,paid,failed,refunded'],
            'admin_note' => ['nullable', 'string', 'max:2000'],
        ]);

        $order->update([
            'status' => $validated['status'],
            'payment_status' => $validated['payment_status'],
            'admin_note' => $validated['admin_note'] ?? $order->admin_note,
            'paid_at' => $validated['payment_status'] === 'paid' ? ($order->paid_at ?? now()) : null,
            'payment_verified_at' => $validated['payment_status'] === 'paid' ? ($order->payment_verified_at ?? now()) : null,
            'payment_verified_by' => $validated['payment_status'] === 'paid' ? $request->user()?->id : null,
        ]);

        $proofStatus = match ($validated['payment_status']) {
            'paid' => 'accepted',
            'failed', 'refunded' => 'rejected',
            'waiting_verification' => 'pending',
            default => null,
        };

        if ($proofStatus && $order->paymentProofs()->exists()) {
            $order->paymentProofs()->latest()->first()?->update([
                'status' => $proofStatus,
                'rejection_reason' => $proofStatus === 'rejected' ? ($validated['admin_note'] ?: 'Bukti pembayaran ditolak admin.') : null,
            ]);
        }

        return back()->with('success', 'Status pesanan diperbarui.');
    }
}
