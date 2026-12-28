import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';

import Breadcrumbs from '@/components/site/breadcrumbs';
import SiteFooter from '@/components/site/site-footer';
import SiteHeader from '@/components/site/site-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { SharedProps } from '@/types';

interface CartItem {
    id: number;
    name: string;
    slug: string;
    quantity: number;
    price: number;
    price_label: string;
    line_total: number;
    url: string;
}

function rupiah(value: number) {
    return 'Rp ' + new Intl.NumberFormat('id-ID').format(value);
}

export default function Cart({ items, subtotal, discount, total, couponCode, canCheckout, customer }: { items: CartItem[]; subtotal: number; discount: number; total: number; couponCode: string; canCheckout: boolean; customer: { name: string; email: string } | null }) {
    const form = useForm({
        name: customer?.name ?? '',
        email: customer?.email ?? '',
        phone: '',
        organization: '',
        payment_method: 'bank_transfer',
        note: '',
    });

    const couponForm = useForm({ code: couponCode });

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        form.post('/checkout');
    };

    const submitCoupon = (event: React.FormEvent) => {
        event.preventDefault();
        couponForm.post('/keranjang/coupon');
    };

    return (
        <>
            <Head title="Keranjang" />
            <SiteHeader />
            <main className="min-h-[70vh] bg-ice/40">
                <section className="border-b border-border bg-white">
                    <div className="container-page py-8">
                        <Breadcrumbs items={[{ label: 'Beranda', href: '/' }, { label: 'Keranjang' }]} />
                        <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-navy">Keranjang paket</h1>
                    </div>
                </section>

                <div className="container-page py-10">
                    {items.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-border bg-white px-6 py-16 text-center">
                            <ShoppingBag className="mx-auto h-10 w-10 text-brand-400" aria-hidden="true" />
                            <h2 className="mt-4 font-display text-xl font-bold text-navy">Keranjang masih kosong</h2>
                            <p className="mt-2 text-sm text-muted-foreground">Tambahkan paket layanan yang ingin Anda diskusikan.</p>
                            <Button asChild className="mt-6 rounded-lg"><Link href="/paket">Lihat paket</Link></Button>
                        </div>
                    ) : (
                        <div className="grid gap-8 lg:grid-cols-[1.55fr_0.75fr]">
                            <div className="space-y-3">
                                {items.map((item) => (
                                    <article key={item.slug} className="rounded-xl border border-border bg-white p-5">
                                        <div className="flex items-start gap-4">
                                            <div className="flex-1">
                                                <Link href={item.url} className="font-display text-lg font-bold text-navy hover:text-brand-700">{item.name}</Link>
                                                <p className="mt-1 text-sm text-muted-foreground">{item.price_label}</p>
                                            </div>
                                            <button type="button" aria-label={`Hapus ${item.name}`} onClick={() => router.delete(`/keranjang/${item.slug}`)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600">
                                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                                            </button>
                                        </div>
                                        <div className="mt-5 flex items-center justify-between">
                                            <div className="flex items-center rounded-lg border border-border">
                                                <button type="button" aria-label="Kurangi jumlah" onClick={() => router.patch(`/keranjang/${item.slug}`, { quantity: item.quantity - 1 })} className="p-2 text-navy"><Minus className="h-4 w-4" /></button>
                                                <span className="w-10 text-center text-sm font-semibold">{item.quantity}</span>
                                                <button type="button" aria-label="Tambah jumlah" onClick={() => router.patch(`/keranjang/${item.slug}`, { quantity: item.quantity + 1 })} className="p-2 text-navy"><Plus className="h-4 w-4" /></button>
                                            </div>
                                            <p className="font-display font-bold text-navy">{item.price > 0 ? rupiah(item.line_total) : 'Custom quotation'}</p>
                                        </div>
                                    </article>
                                ))}
                            </div>

                            <aside className="h-fit rounded-xl border border-border bg-white p-5 lg:sticky lg:top-24">
                                <h2 className="font-display text-lg font-bold text-navy">Ringkasan pesanan</h2>
                                <div className="mt-4 space-y-2 border-b border-border pb-4 text-sm">
                                    <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><strong className="text-navy">{subtotal > 0 ? rupiah(subtotal) : 'Tentukan penawaran'}</strong></div>
                                    {discount > 0 ? <div className="flex justify-between text-success"><span>Diskon {couponCode}</span><strong>- {rupiah(discount)}</strong></div> : null}
                                    <div className="flex justify-between border-t border-border pt-2"><span className="text-muted-foreground">Total</span><strong className="font-display text-navy">{total > 0 ? rupiah(total) : 'Tentukan penawaran'}</strong></div>
                                </div>
                                <form className="mt-4 flex gap-2" onSubmit={submitCoupon}>
                                    <input value={couponForm.data.code} onChange={(event) => couponForm.setData('code', event.target.value)} placeholder="Kode diskon" className="h-10 min-w-0 flex-1 rounded-lg border border-border px-3 text-sm" />
                                    <Button type="submit" variant="outline" size="sm" className="rounded-lg" disabled={couponForm.processing}>Pakai</Button>
                                </form>
                                {couponForm.errors.code ? <p className="mt-2 text-xs text-red-600">Kode diskon wajib diisi.</p> : null}
                                {couponCode ? <button type="button" onClick={() => router.delete('/keranjang/coupon')} className="mt-2 text-xs font-semibold text-red-600">Hapus diskon</button> : null}
                                {canCheckout ? <form className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2" onSubmit={submit}>
                                    <div><Label htmlFor="name">Nama lengkap</Label><Input id="name" value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} required /></div>
                                    <div><Label htmlFor="email">Email</Label><Input id="email" type="email" value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} required /></div>
                                    <div><Label htmlFor="phone">WhatsApp</Label><Input id="phone" value={form.data.phone} onChange={(e) => form.setData('phone', e.target.value)} /></div>
                                    <div><Label htmlFor="organization">Organisasi / brand</Label><Input id="organization" value={form.data.organization} onChange={(e) => form.setData('organization', e.target.value)} /></div>
                                    <div><Label htmlFor="payment_method">Metode pembayaran</Label><select id="payment_method" value={form.data.payment_method} onChange={(e) => form.setData('payment_method', e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-3 text-sm"><option value="bank_transfer">Transfer bank</option><option value="qris">QRIS</option><option value="invoice">Tagihan / invoice</option></select></div>
                                    <div className="sm:col-span-2"><Label htmlFor="note">Catatan</Label><textarea id="note" value={form.data.note} onChange={(e) => form.setData('note', e.target.value)} className="mt-1 min-h-14 w-full rounded-lg border border-border px-3 py-2 text-sm" /></div>
                                    {form.errors.name || form.errors.email ? <p className="text-xs text-red-600 sm:col-span-2">Periksa kembali data kontak Anda.</p> : null}
                                    <Button type="submit" disabled={form.processing} className="w-full rounded-lg sm:col-span-2">Buat pesanan <ArrowRight className="h-4 w-4" /></Button>
                                </form> : <div className="mt-5 rounded-lg border border-brand-200 bg-brand-50 p-4"><p className="text-sm font-semibold text-navy">Masuk dulu untuk membuat pesanan</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Keranjang boleh dipakai sebagai tamu. Login diperlukan sebelum checkout.</p><Button asChild className="mt-3 w-full rounded-lg"><Link href="/login">Masuk untuk memesan</Link></Button><Link href="/daftar" className="mt-3 block text-center text-xs font-semibold text-brand-700">Belum punya akun? Daftar</Link></div>}
                            </aside>
                        </div>
                    )}
                </div>
            </main>
            <SiteFooter />
        </>
    );
}
