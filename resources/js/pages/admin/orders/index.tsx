import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';

import AdminLayout from '@/components/admin/admin-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface OrderRow {
    id: number;
    code: string;
    customer_name: string;
    customer_email: string;
    status: string;
    status_label: string;
    payment_status: string;
    payment_status_label: string;
    total: number;
    created_at: string;
    item_count: number;
    payment_reference: string | null;
    payment_submitted_at: string | null;
    proofs: { id: number; name: string; size: string; status: string; mime_type: string; download_url: string; preview_url: string; created_at: string | null }[];
}

function rupiah(value: number) {
    return 'Rp ' + new Intl.NumberFormat('id-ID').format(value);
}

export default function OrdersIndex({ orders, filters, statuses, paymentStatuses }: { orders: { data: OrderRow[]; meta: { current_page: number; last_page: number; total: number } }; filters: { q: string; status: string; payment_status: string }; statuses: Record<string, string>; paymentStatuses: Record<string, string> }) {
    const [editing, setEditing] = useState<OrderRow | null>(null);
    const form = useForm({ status: 'pending', payment_status: 'pending', admin_note: '' });

    const openEdit = (order: OrderRow) => {
        setEditing(order);
        form.setData({ status: order.status, payment_status: order.payment_status, admin_note: '' });
    };

    const applyFilters = (name: string, value: string) => router.get('/admin/orders', { ...filters, [name]: value }, { preserveState: true, replace: true });

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (editing) form.patch(`/admin/orders/${editing.id}`);
    };

    return (
        <AdminLayout title="Pesanan" description="Kelola status pengerjaan dan pembayaran pesanan pelanggan.">
            <Head title="Pesanan" />
            <div className="grid gap-4 rounded-xl border border-border bg-white p-4 md:grid-cols-[1fr_220px_220px]">
                <Input value={filters.q} onChange={(e) => applyFilters('q', e.target.value)} placeholder="Cari kode, nama, atau email" />
                <select value={filters.status} onChange={(e) => applyFilters('status', e.target.value)} className="h-10 rounded-lg border border-border bg-white px-3 text-sm"><option value="">Semua status</option>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
                <select value={filters.payment_status} onChange={(e) => applyFilters('payment_status', e.target.value)} className="h-10 rounded-lg border border-border bg-white px-3 text-sm"><option value="">Semua pembayaran</option>{Object.entries(paymentStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
            </div>

            <div className="mt-5 overflow-hidden rounded-xl border border-border bg-white">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-border bg-ice/60 text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-4 py-3">Pesanan</th><th className="px-4 py-3">Pelanggan</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Pembayaran</th><th className="px-4 py-3">Total</th><th className="px-4 py-3"></th></tr></thead>
                        <tbody>{orders.data.map((order) => <tr key={order.id} className="border-b border-border last:border-0"><td className="px-4 py-4"><p className="font-semibold text-navy">{order.code}</p><p className="mt-1 text-xs text-muted-foreground">{order.item_count} paket</p></td><td className="px-4 py-4"><p className="font-medium text-navy">{order.customer_name}</p><p className="mt-1 text-xs text-muted-foreground">{order.customer_email}</p></td><td className="px-4 py-4"><span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">{order.status_label}</span></td><td className="px-4 py-4"><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">{order.payment_status_label}</span>{order.proofs.length > 0 ? <span className="ml-2 rounded-full bg-brand-100 px-2 py-1 text-[0.65rem] font-bold text-brand-700">{order.proofs.length} bukti</span> : null}</td><td className="px-4 py-4 font-medium text-navy">{order.total > 0 ? rupiah(order.total) : 'Penawaran'}</td><td className="px-4 py-4 text-right"><Button type="button" variant="outline" size="sm" onClick={() => openEdit(order)}>Kelola</Button></td></tr>)}</tbody>
                    </table>
                </div>
                {orders.data.length === 0 ? <div className="px-5 py-12 text-center text-sm text-muted-foreground">Belum ada pesanan.</div> : null}
            </div>

            {editing ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/30 p-4"><form onSubmit={submit} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-white p-5 shadow-xl"><div className="flex items-center justify-between"><div><p className="text-xs text-muted-foreground">{editing.code}</p><h2 className="mt-1 font-display text-lg font-bold text-navy">Kelola pesanan</h2></div><button type="button" onClick={() => setEditing(null)} className="text-sm text-muted-foreground">Tutup</button></div><div className="mt-5 grid gap-4 sm:grid-cols-2"><div><Label>Status proyek</Label><select value={form.data.status} onChange={(e) => form.setData('status', e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-border px-3 text-sm">{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div><div><Label>Status pembayaran</Label><select value={form.data.payment_status} onChange={(e) => form.setData('payment_status', e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-border px-3 text-sm">{Object.entries(paymentStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div></div>{editing.payment_reference ? <p className="mt-4 rounded-lg bg-ice px-3 py-2 text-xs text-navy">Referensi pembayaran: <strong>{editing.payment_reference}</strong></p> : null}
            {editing.proofs.length > 0 ? <div className="mt-4"><Label>Bukti pembayaran</Label><div className="mt-2 space-y-3">{editing.proofs.map((proof) => <div key={proof.id} className="overflow-hidden rounded-lg border border-border"><div className="flex items-center justify-between px-3 py-2 text-sm"><span className="text-navy">{proof.name} · {proof.size}</span><div className="flex items-center gap-2"><span className="text-xs font-semibold uppercase text-muted-foreground">{proof.status}</span><a href={proof.download_url} className="text-xs font-semibold text-brand-700">Unduh</a></div></div>{proof.mime_type.startsWith('image/') ? <img src={proof.preview_url} alt={`Bukti pembayaran ${proof.name}`} className="max-h-72 w-full bg-ice object-contain" /> : <iframe src={proof.preview_url} title={`Bukti pembayaran ${proof.name}`} className="h-72 w-full bg-white" />}</div>)}</div></div> : null}
            <div className="mt-4"><Label>Catatan internal</Label><textarea value={form.data.admin_note} onChange={(e) => form.setData('admin_note', e.target.value)} className="mt-1 min-h-20 w-full rounded-lg border border-border px-3 py-2 text-sm" /></div><Button type="submit" disabled={form.processing} className="mt-5 w-full rounded-lg">Simpan perubahan</Button></form></div> : null}
        </AdminLayout>
    );
}
