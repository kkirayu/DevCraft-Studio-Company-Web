import { Link, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';
import { LoaderCircle, UserPlus } from 'lucide-react';

import AuthShell from '@/components/auth/auth-shell';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function Register() {
    const form = useForm({ name: '', email: '', password: '', password_confirmation: '' });

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        form.post('/daftar', { onFinish: () => form.reset('password', 'password_confirmation') });
    };

    return (
        <AuthShell
            title="Daftar Akun Pelanggan"
            heading="Daftar akun pelanggan"
            description="Kelola pesanan dan cek status proyek serta pembayaran dari satu akun."
            footer={<p>Sudah punya akun? <Link href="/login" className="font-semibold text-brand-700 hover:underline">Masuk</Link></p>}
        >
            <form onSubmit={submit} className="space-y-4">
                <div><Label htmlFor="name">Nama lengkap</Label><Input id="name" value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} required className="mt-1.5" /><InputError message={form.errors.name} /></div>
                <div><Label htmlFor="email">Email</Label><Input id="email" type="email" value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} required className="mt-1.5" /><InputError message={form.errors.email} /></div>
                <div><Label htmlFor="password">Kata sandi</Label><Input id="password" type="password" value={form.data.password} onChange={(e) => form.setData('password', e.target.value)} required className="mt-1.5" /><InputError message={form.errors.password} /></div>
                <div><Label htmlFor="password_confirmation">Ulangi kata sandi</Label><Input id="password_confirmation" type="password" value={form.data.password_confirmation} onChange={(e) => form.setData('password_confirmation', e.target.value)} required className="mt-1.5" /></div>
                <Button type="submit" disabled={form.processing} className="w-full rounded-xl">
                    {form.processing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Daftar
                </Button>
            </form>
        </AuthShell>
    );
}
