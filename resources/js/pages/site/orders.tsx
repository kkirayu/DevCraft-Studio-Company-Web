import { Head, Link, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import { Upload } from 'lucide-react';

import Breadcrumbs from '@/components/site/breadcrumbs';
import SiteFooter from '@/components/site/site-footer';
import SiteHeader from '@/components/site/site-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface PaymentInstructions {
    bank_name: string | null;
    bank_account_name: string | null;
    bank_account_number: string | null;
    qris_image: string | null;
    qris_note: string | null;
    invoice_note: string | null;
    manual_note: string | null;
}

interface CustomerOrder {
    id: number;
    code: string;
    status: string;
    status_label: string;
    payment_status: string;
    payment_status_label: string;
    payment_method: string | null;
    payment_reference: string | null;
    payment_submitted_at: string | null;
    total: number;
    created_at: string;
    items: { name: string; quantity: number }[];
    payment_instructions: PaymentInstructions;
    proofs: { id: number; name: string; status: string; size: string; download_url: string }[];
}

function rupiah(value: number) {
    return 'Rp ' + new Intl.NumberFormat('id-ID').format(value);
}

function PaymentCard({ order }: { order: CustomerOrder }) {
    const form = useForm({ proof: null as File | null, payment_reference: order.payment_reference ?? '' });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post(`/pesanan/${order.id}/bukti-bayar`, { forceFormData: true });
    };

    const instructions = order.payment_instructions;

    return (
        <article className="rounded-xl border border-border bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div><p className="text-xs text-muted-foreground">Kode pesanan</p><p className="mt-1 font-display text-lg font-bold text-navy">{order.code}</p></div>
                <div className="text-right"><p className="text-xs text-muted-foreground">Total</p><p className="mt-1 font-display font-bold text-navy">{order.total > 0 ? rupiah(order.total) : 'Penawaran'}</p></div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg bg-ice p-3"><p className="text-xs text-muted-foreground">Status pesanan</p><p className="mt-1 text-sm font-semibold text-navy">{order.status_label}</p></div>
                <div className="rounded-lg bg-ice p-3"><p className="text-xs text-muted-foreground">Status pembayaran</p><p className="mt-1 text-sm font-semibold text-navy">{order.payment_status_label}</p></div>
            </div>

            <div className="mt-4 text-sm text-muted-foreground">{order.items.map((item) => `${item.quantity}x ${item.name}`).join(', ')}</div>

            {order.payment_status !== 'paid' ? (
                <div className="mt-5 grid gap-4 rounded-xl border border-border bg-ice/40 p-4 lg:grid-cols-2">
                    <div>
                        <p className="text-sm font-bold text-navy">Instruksi pembayaran</p>
                        {order.payment_method === 'bank_transfer' ? (
                            <div className="mt-2 space-y-1 text-sm text-muted-foreground"><p>Bank: <strong className="text-navy">{instructions.bank_name || 'Belum dikonfigurasi'}</strong></p><p>Pemilik: <strong className="text-navy">{instructions.bank_account_name || '-'}</strong></p><p>Nomor: <strong className="text-navy">{instructions.bank_account_number || '-'}</strong></p></div>
                        ) : null}
                        {order.payment_method === 'qris' ? (
                            <div className="mt-2 text-sm text-muted-foreground">{instructions.qris_image ? <img src={instructions.qris_image} alt="QRIS" className="mt-2 max-h-64 rounded-lg border border-border bg-white object-contain p-2" /> : <p>QRIS belum dikonfigurasi.</p>}<p className="mt-2">{instructions.qris_note}</p></div>
                        ) : null}
                        {order.payment_method === 'invoice' ? <p className="mt-2 text-sm text-muted-foreground">{instructions.invoice_note || 'Invoice akan dikirim oleh admin.'}</p> : null}
                        {instructions.manual_note ? <p className="mt-3 text-xs text-muted-foreground">{instructions.manual_note}</p> : null}
                    </div>

                    <form onSubmit={submit} className="space-y-3">
                        <div><Label htmlFor={`reference-${order.code}`}>Kode/referensi transfer</Label><Input id={`reference-${order.code}`} value={form.data.payment_reference} onChange={(event) => form.setData('payment_reference', event.target.value)} placeholder="Contoh: 123456 atau nama pengirim" /></div>
                        <div><Label htmlFor={`proof-${order.code}`}>Bukti pembayaran</Label><input id={`proof-${order.code}`} type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={(event) => form.setData('proof', event.target.files?.[0] ?? null)} className="mt-1 block w-full text-xs text-muted-foreground" required /></div>
                        {form.errors.proof ? <p className="text-xs text-red-600">{form.errors.proof}</p> : null}
                        <Button type="submit" disabled={form.processing} className="w-full rounded-lg"><Upload className="h-4 w-4" />Kirim bukti pembayaran</Button>
                    </form>
                </div>
            ) : null}

            {order.proofs.length > 0 ? <div className="mt-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Bukti terkirim</p><div className="mt-2 space-y-2">{order.proofs.map((proof) => <a key={proof.id} href={proof.download_url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm text-navy"><span>{proof.name} · {proof.size}</span><strong className="text-xs uppercase">{proof.status}</strong></a>)}</div></div> : null}
        </article>
    );
}

export default function CustomerOrders({ orders }: { orders: CustomerOrder[] }) {
    return (
        <>
            <Head title="Pesanan Saya" />
            <SiteHeader />
            <main className="min-h-[70vh] bg-ice/40">
                <section className="border-b border-border bg-white"><div className="container-page py-8"><Breadcrumbs items={[{ label: 'Beranda', href: '/' }, { label: 'Pesanan Saya' }]} /><h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-navy">Pesanan Saya</h1></div></section>
                <div className="container-page py-10">{orders.length === 0 ? <div className="rounded-xl border border-dashed border-border bg-white px-5 py-12 text-center text-sm text-muted-foreground">Belum ada pesanan yang terhubung dengan akun ini.</div> : <div className="space-y-4">{orders.map((order) => <PaymentCard key={order.code} order={order} />)}</div>}</div>
            </main>
            <SiteFooter />
        </>
    );
}
