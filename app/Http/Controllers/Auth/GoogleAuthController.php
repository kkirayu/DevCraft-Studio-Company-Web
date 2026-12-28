<?php

namespace App\Http\Controllers\Auth;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Symfony\Component\HttpFoundation\RedirectResponse as SymfonyRedirectResponse;

class GoogleAuthController extends Controller
{
    public function redirect(): SymfonyRedirectResponse
    {
        abort_unless($this->configured(), 503, 'Login Google belum dikonfigurasi.');

        return Socialite::driver('google')->redirect();
    }

    public function callback(Request $request): RedirectResponse
    {
        abort_unless($this->configured(), 503, 'Login Google belum dikonfigurasi.');

        try {
            $googleUser = Socialite::driver('google')->user();
        } catch (\Throwable) {
            return redirect()->route('login')->with('error', 'Login Google gagal atau dibatalkan. Silakan coba lagi.');
        }

        $email = Str::lower((string) $googleUser->getEmail());

        if ($email === '' || ! $googleUser->getId()) {
            return redirect()->route('login')->with('error', 'Akun Google tidak memiliki email yang dapat digunakan.');
        }

        $user = User::query()->where('google_id', $googleUser->getId())->first()
            ?? User::query()->whereRaw('LOWER(email) = ?', [$email])->first();

        if ($user) {
            if ($user->role !== UserRole::Customer) {
                return redirect()->route('login')->with('error', 'Akun Google ini digunakan untuk akun tim. Gunakan email dan kata sandi admin.');
            }

            $user->forceFill([
                'google_id' => $googleUser->getId(),
                'avatar' => $googleUser->getAvatar(),
                'email_verified_at' => $user->email_verified_at ?? now(),
                'last_login_at' => now(),
            ])->save();
        } else {
            $user = User::query()->create([
                'name' => $googleUser->getName() ?: 'Pelanggan DevCraft',
                'email' => $email,
                'google_id' => $googleUser->getId(),
                'avatar' => $googleUser->getAvatar(),
                'password' => bcrypt(Str::random(32)),
                'role' => UserRole::Customer->value,
                'is_active' => true,
                'email_verified_at' => now(),
                'last_login_at' => now(),
            ]);
        }

        Order::query()->whereRaw('LOWER(customer_email) = ?', [$email])->update(['user_id' => $user->id]);

        Auth::login($user, true);
        $request->session()->regenerate();

        return redirect()->route('pesanan.saya');
    }

    private function configured(): bool
    {
        return filled(config('services.google.client_id'))
            && filled(config('services.google.client_secret'))
            && filled(config('services.google.redirect'));
    }
}
