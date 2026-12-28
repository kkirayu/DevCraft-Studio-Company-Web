import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';

import AdminLayout from '@/components/admin/admin-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface CouponRow {
    id: number;
    code: string;
    name: string;
    type: 'percentage' | 'fixed';
    value: number;
    minimum_total: number;
    maximum_discount: number | null;
    usage_limit: number | null;
    used_count: number;
    starts_at: string | null;
    expires_at: string | null;
    is_active: boolean;
}

export default function CouponsIndex({ coupons }: { coupons: CouponRow[] }) {
    const [editing, setEditing] = useState<CouponRow | null>(null);
    const [formOpen, setFormOpen] = useState(false);
    const form = useForm({ code: '', name: '', type: 'percentage', value: 10, minimum_total: 0, maximum_discount: '', usage_limit: '', starts_at: '', expires_at: '', is_active: true as boolean });

    const openNew = () => {
        setEditing(null);
        setFormOpen(true);
        form.reset();
    };

    const openEdit = (coupon: CouponRow) => {
        setEditing(coupon);
        setFormOpen(true);
        form.setData({ code: coupon.code, name: coupon.name, type: coupon.type, value: coupon.value, minimum_total: coupon.minimum_total, maximum_discount: coupon.maximum_discount?.toString() ?? '', usage_limit: coupon.usage_limit?.toString() ?? '', starts_at: coupon.starts_at ?? '', expires_at: coupon.expires_at ?? '', is_active: coupon.is_active });
    };

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        form.transform((data) => ({ ...data, maximum_discount: data.maximum_discount === '' ? null : Number(data.maximum_discount), usage_limit: data.usage_limit === '' ? null : Number(data.usage_limit) }));
        if (editing) form.put(`/admin/coupons/${editing.id}`);
        else form.post('/admin/coupons');
    };

    return (
        <AdminLayout title="Kupon" description="Kelola diskon untuk keranjang pelanggan.">
            <Head title="Kupon" />
            <div className="mb-4 flex justify-end"><Button type="button" onClick={openNew}>Kupon baru</Button></div>
            <div className="overflow-hidden rounded-xl border border-border bg-white">
                <table className="w-full text-left text-sm"><thead className="border-b border-border bg-ice/60 text-xs uppercase text-muted-foreground"><tr><th className="px-4 py-3">Kode</th><th className="px-4 py-3">Nilai</th><th className="px-4 py-3">Pemakaian</th><th className="px-4 py-3">Status</th><th className="px-4 py-3"></th></tr></thead>
                    <tbody>{coupons.map((coupon) => <tr key={coupon.id} className="border-b border-border last:border-0"><td className="px-4 py-4"><p className="font-semibold text-navy">{coupon.code}</p><p className="text-xs text-muted-foreground">{coupon.name}</p></td><td className="px-4 py-4">{coupon.type === 'percentage' ? `${coupon.value}%` : `Rp ${coupon.value}`}</td><td className="px-4 py-4">{coupon.used_count}{coupon.usage_limit ? ` / ${coupon.usage_limit}` : ''}</td><td className="px-4 py-4">{coupon.is_active ? 'Aktif' : 'Nonaktif'}</td><td className="px-4 py-4 text-right"><Button type="button" variant="outline" size="sm" onClick={() => openEdit(coupon)}>Edit</Button></td></tr>)}</tbody>
                </table>
                {coupons.length === 0 ? <div className="px-5 py-12 text-center text-sm text-muted-foreground">Belum ada kupon diskon.</div> : null}
            </div>

            {!formOpen ? null : <div className="mt-5 rounded-xl border border-border bg-white p-5"><form onSubmit={submit} className="grid gap-4 md:grid-cols-2"><div><Label>Kode kupon</Label><Input value={form.data.code} onChange={(e) => form.setData('code', e.target.value)} required /></div><div><Label>Nama</Label><Input value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} required /></div><div><Label>Tipe</Label><select value={form.data.type} onChange={(e) => form.setData('type', e.target.value as 'percentage' | 'fixed')} className="mt-1 h-10 w-full rounded-lg border border-border px-3 text-sm"><option value="percentage">Persentase</option><option value="fixed">Nominal tetap</option></select></div><div><Label>Nilai</Label><Input type="number" value={form.data.value} onChange={(e) => form.setData('value', Number(e.target.value))} required /></div><div><Label>Minimum total</Label><Input type="number" value={form.data.minimum_total} onChange={(e) => form.setData('minimum_total', Number(e.target.value))} /></div><div><Label>Maksimum diskon</Label><Input type="number" value={form.data.maximum_discount} onChange={(e) => form.setData('maximum_discount', e.target.value)} /></div><div><Label>Batas pemakaian</Label><Input type="number" value={form.data.usage_limit} onChange={(e) => form.setData('usage_limit', e.target.value)} /></div><div><Label>Aktif</Label><select value={form.data.is_active ? '1' : '0'} onChange={(e) => form.setData('is_active', e.target.value === '1')} className="mt-1 h-10 w-full rounded-lg border border-border px-3 text-sm"><option value="1">Aktif</option><option value="0">Nonaktif</option></select></div><div className="md:col-span-2 flex gap-2"><Button type="submit" disabled={form.processing}>{editing ? 'Simpan' : 'Buat kupon'}</Button>{editing ? <Button type="button" variant="outline" onClick={() => router.delete(`/admin/coupons/${editing.id}`)}>Hapus</Button> : null}<Button type="button" variant="outline" onClick={() => { setEditing(null); setFormOpen(false); form.reset(); }}>Batal</Button></div></form></div>}
        </AdminLayout>
    );
}
