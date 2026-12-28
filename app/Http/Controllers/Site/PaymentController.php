<?php

namespace App\Http\Controllers\Site;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PaymentController extends Controller
{
    public function storeProof(Request $request, Order $order): RedirectResponse
    {
        abort_unless($request->user()?->role->value === 'customer', 403);
        abort_unless($order->user_id === $request->user()->id, 403);

        $validated = $request->validate([
            'proof' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'payment_reference' => ['nullable', 'string', 'max:100'],
        ]);

        $file = $request->file('proof');
        $path = $file->store('payment-proofs/'.$order->id, 'local');

        $order->paymentProofs()->create([
            'disk' => 'local',
            'path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'mime_type' => $file->getMimeType() ?: 'application/octet-stream',
            'size' => $file->getSize() ?: 0,
            'status' => 'pending',
        ]);

        $order->update([
            'payment_status' => 'waiting_verification',
            'payment_reference' => $validated['payment_reference'] ?? $order->payment_reference,
            'payment_submitted_at' => now(),
            'payment_verified_at' => null,
            'payment_verified_by' => null,
        ]);

        return back()->with('success', 'Bukti pembayaran dikirim dan menunggu verifikasi admin.');
    }

    public function previewProof(Request $request, Order $order, int $proofId): StreamedResponse
    {
        $proof = $order->paymentProofs()->whereKey($proofId)->firstOrFail();

        $canAdmin = $request->user()?->can('manage-leads') ?? false;
        $isOwner = $request->user()?->role->value === 'customer' && $order->user_id === $request->user()->id;

        abort_unless($isOwner || $canAdmin, 403);
        abort_unless(Storage::disk($proof->disk)->exists($proof->path), 404);

        $stream = Storage::disk($proof->disk)->readStream($proof->path);

        return response()->stream(function () use ($stream) {
            fpassthru($stream);
            if (is_resource($stream)) {
                fclose($stream);
            }
        }, 200, [
            'Content-Type' => $proof->mime_type,
            'Content-Disposition' => 'inline; filename="'.str_replace(['"', '\\'], '', $proof->original_name).'"',
            'Cache-Control' => 'private, no-store, no-cache, must-revalidate',
        ]);
    }

    public function downloadProof(Request $request, Order $order, int $proofId): StreamedResponse
    {
        $proof = $order->paymentProofs()->whereKey($proofId)->firstOrFail();

        $isOwner = $request->user()?->role->value === 'customer' && $order->user_id === $request->user()->id;
        $canAdmin = $request->user()?->can('manage-leads') ?? false;

        abort_unless($isOwner || $canAdmin, 403);

        abort_unless(Storage::disk($proof->disk)->exists($proof->path), 404);

        return Storage::disk($proof->disk)->download($proof->path, $proof->original_name);
    }
}
