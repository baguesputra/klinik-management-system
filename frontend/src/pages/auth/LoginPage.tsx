import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '@/api/auth.api';
import { BACKEND_URL, getApiErrorMessage } from '@/lib/axios';
import { useAuthStore } from '@/stores/auth.store';
import { ClinicLogo } from '@/components/shared/ClinicLogo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';

const loginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { role: 'Super Admin', email: 'superadmin@klinik.com', pass: 'SuperAdmin123' },
  { role: 'Admin Klinik', email: 'admin@klinik.com', pass: 'Admin1234' },
  { role: 'Perawat', email: 'perawat@klinik.com', pass: 'Perawat1234' },
  { role: 'Dokter', email: 'dr.budi@klinik.com', pass: 'Dokter1234' },
  { role: 'Apoteker', email: 'apoteker@klinik.com', pass: 'Apoteker1234' },
  { role: 'Kasir', email: 'kasir@klinik.com', pass: 'Kasir1234' },
  { role: 'Pasien', email: 'andi.wijaya@gmail.com', pass: 'Pasien1234' },
];

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);
  const [showPassword, setShowPassword] = useState(false);
  const [showDemo, setShowDemo] = useState(false);

  const authError = searchParams.get('error');

  useEffect(() => {
    if (authError === 'google_auth_failed') {
      toast.error('Autentikasi Google gagal. Silakan coba lagi.');
    }
  }, [authError]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const session = await authApi.login(values);
      setSession(session);
      toast.success(`Selamat datang kembali, ${session.user.name}!`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleQuickDemo = async (email: string, pass: string) => {
    setValue('email', email);
    setValue('password', pass);
    await onSubmit({ email, password: pass });
  };

  const handleGoogleLogin = () => {
    window.location.href = `${BACKEND_URL}/api/v1/auth/google`;
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50">
      {/* Left Branding Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-800 to-cyan-950 p-12 text-white relative overflow-hidden">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -left-16 bottom-12 h-72 w-72 rounded-full bg-teal-400/10 blur-3xl" />

        <div className="relative z-10">
          <ClinicLogo dark />
        </div>

        <div className="relative z-10 space-y-6 max-w-lg">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-semibold text-cyan-200">
            <Sparkles className="h-3.5 w-3.5" />
            Terintegrasi Penuh: Poli, Farmasi &amp; Kasir
          </div>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Kelola Operasional Klinik Lebih Cepat, Presisi &amp; Modern.
          </h1>
          <p className="text-slate-300 leading-relaxed">
            Dari pendaftaran pasien dan pemanggilan antrian real-time, ruang konsultasi
            rekam medis digital, penyiapan resep farmasi, hingga kasir POS BPJS &amp;
            laporan keuangan.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
              <Stethoscope className="h-5 w-5 text-cyan-300" />
              <p className="mt-2 text-sm font-semibold">Alur Klinis Terpadu</p>
              <p className="mt-1 text-xs text-slate-300">
                Rekam medis, tanda vital, peringatan alergi &amp; resep elektronik.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
              <ShieldCheck className="h-5 w-5 text-emerald-300" />
              <p className="mt-2 text-sm font-semibold">RBAC 6 Peran</p>
              <p className="mt-1 text-xs text-slate-300">
                Hak akses terkontrol untuk Admin, Dokter, Apoteker, Kasir &amp; Pasien.
              </p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          &copy; {new Date().getFullYear()} Klinik Management System. Seluruh layanan operasional klinik lokal Indonesia.
        </p>
      </div>

      {/* Right Login Form */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <ClinicLogo />
          </div>

          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Masuk ke Akun Anda
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Masukkan email dan kata sandi untuk mengakses sistem klinik.
            </p>
          </div>

          {authError === 'google_auth_failed' && (
            <Alert variant="destructive">
              Autentikasi dengan Google gagal atau dibatalkan. Silakan coba kembali.
            </Alert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Alamat Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  id="email"
                  type="email"
                  placeholder="nama@klinik.com"
                  className="pl-9"
                  {...register('email')}
                />
              </div>
              {errors.email && (
                <p className="text-xs text-rose-600">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Kata Sandi</Label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-cyan-700 hover:underline"
                >
                  Lupa kata sandi?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="pl-9 pr-10"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Tampilkan atau sembunyikan kata sandi"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-rose-600">{errors.password.message}</p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full h-10.5 rounded-xl font-semibold"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Sedang Masuk...' : 'Masuk'}
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-slate-50 px-3 font-semibold text-slate-400">
                atau lanjutkan dengan
              </span>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full h-10.5 rounded-xl font-semibold"
            onClick={handleGoogleLogin}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            Masuk dengan Google
          </Button>

          <p className="text-center text-sm text-slate-600">
            Belum memiliki akun pasien?{' '}
            <Link
              to="/register"
              className="font-semibold text-cyan-700 hover:underline"
            >
              Daftar Sekarang
            </Link>
          </p>

          {/* Collapsible Demo Helper */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <button
              type="button"
              onClick={() => setShowDemo((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold text-slate-600 cursor-pointer"
            >
              <span>Akses Cepat Akun Demo (6 Role Seed)</span>
              {showDemo ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>

            {showDemo && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => handleQuickDemo(acc.email, acc.pass)}
                    disabled={isSubmitting}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-left transition-colors hover:border-cyan-300 hover:bg-cyan-50/70 cursor-pointer"
                  >
                    <p className="text-xs font-bold text-slate-800">{acc.role}</p>
                    <p className="truncate text-[11px] text-slate-500">{acc.email}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
