import { Head, Link, useForm } from '@inertiajs/react';
import { CheckCircle2, Clock3, PackageCheck, Search } from 'lucide-react';

import Breadcrumbs from '@/components/site/breadcrumbs';
import SiteFooter from '@/components/site/site-footer';
import SiteHeader from '@/components/site/site-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface TrackedOrder {
    code: string;
    customer_name: string;
    status: string;
    status_label: string;
    payment_status: string;
    payment_status_label: string;
    payment_method: string;
    total: number;
    created_at: string;
    paid_at: string | null;
    items: { name: string; quantity: number; unit_price: number; total: number }[];
}

function rupiah(value: number) {
    return 'Rp ' + new Intl.NumberFormat('id-ID').format(value);
}

export default function OrderTracking({ lookup, order }: { lookup: { code: string; email: string }; order: TrackedOrder | null }) {
    const form = useForm({ code: lookup.code, email: lookup.email });

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        form.get('/pesanan/status', { preserveScroll: true });
    };

    return (
        <>
            <Head title="Status Pesanan" />
            <SiteHeader />
            <main className="min-h-[70vh] bg-ice/40">
                <section className="border-b border-border bg-white">
                    <div className="container-page py-8">
                        <Breadcrumbs items={[{ label: 'Beranda', href: '/' }, { label: 'Status Pesanan' }]} />
                        <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-navy">Status pesanan</h1>
                        <p className="mt-2 text-sm text-muted-foreground">Masukkan kode pesanan dan email untuk melihat status proyek dan pembayaran.</p>
                    </div>
                </section>

                <div className="container-page py-10">
                    <form onSubmit={submit} className="mx-auto grid max-w-3xl gap-3 rounded-xl border border-border bg-white p-5 sm:grid-cols-[1fr_1.2fr_auto] sm:items-end">
                        <div><Label htmlFor="code">Kode pesanan</Label><Input id="code" value={form.data.code} onChange={(e) => form.setData('code', e.target.value)} placeholder="DC-XXXXXXXX" required /></div>
                        <div><Label htmlFor="email">Email</Label><Input id="email" type="email" value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} required /></div>
                        <Button type="submit" className="h-10 rounded-lg"><Search className="h-4 w-4" />Cek Status</Button>
                    </form>

                    {lookup.code && lookup.email ? (
                        order ? (
                            <div className="mx-auto mt-6 max-w-3xl overflow-hidden rounded-xl border border-border bg-white">
                                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border p-5">
                                    <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pesanan</p><p className="mt-1 font-display text-xl font-bold text-navy">{order.code}</p></div>
                                    <span className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">{order.status_label}</span>
                                </div>
                                <div className="grid gap-5 p-5 sm:grid-cols-3">
                                    <div className="flex gap-3"><Clock3 className="h-5 w-5 text-brand-600" /><div><p className="text-xs text-muted-foreground">Status proyek</p><p className="mt-1 text-sm font-semibold text-navy">{order.status_label}</p></div></div>
                                    <div className="flex gap-3"><CheckCircle2 className="h-5 w-5 text-brand-600" /><div><p className="text-xs text-muted-foreground">Pembayaran</p><p className="mt-1 text-sm font-semibold text-navy">{order.payment_status_label}</p></div></div>
                                    <div className="flex gap-3"><PackageCheck className="h-5 w-5 text-brand-600" /><div><p className="text-xs text-muted-foreground">Total</p><p className="mt-1 text-sm font-semibold text-navy">{order.total > 0 ? rupiah(order.total) : 'Penawaran'}</p></div></div>
                                </div>
                                <div className="border-t border-border p-5">
                                    {order.items.map((item, index) => <div key={index} className="flex justify-between gap-4 py-2 text-sm"><span className="text-navy"><strong>{item.quantity}x</strong> {item.name}</span><span className="text-muted-foreground">{item.total > 0 ? rupiah(item.total) : 'Custom'}</span></div>)}
                                </div>
                            </div>
                        ) : (
                            <div className="mx-auto mt-6 max-w-3xl rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">Pesanan tidak ditemukan. Pastikan kode dan email sudah benar.</div>
                        )
                    ) : null}
                </div>
            </main>
            <SiteFooter />
        </>
    );
}
