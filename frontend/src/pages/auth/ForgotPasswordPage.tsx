import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '@/api/auth.api';
import { getApiErrorMessage } from '@/lib/axios';
import { ClinicLogo } from '@/components/shared/ClinicLogo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';

const forgotSchema = z.object({
  email: z.string().email('Format email tidak valid'),
});

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (values: { email: string }) => {
    try {
      const res = await authApi.forgotPassword(values.email);
      setSent(true);
      toast.success(res.message || 'Instruksi reset kata sandi telah dikirim.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <ClinicLogo />
        </div>

        <Card className="shadow-sm">
          <CardContent className="p-6 sm:p-8 space-y-5">
            {sent ? (
              <div className="text-center space-y-4 py-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h1 className="text-xl font-bold text-slate-900">
                  Periksa Kotak Masuk Email Anda
                </h1>
                <p className="text-sm text-slate-500">
                  Jika alamat email tersebut terdaftar, kami telah mengirimkan tautan
                  untuk mengatur ulang kata sandi Anda (berlaku 1 jam).
                </p>
                <Button asChild className="w-full">
                  <Link to="/login">Kembali ke Halaman Masuk</Link>
                </Button>
              </div>
            ) : (
              <>
                <div>
                  <h1 className="text-xl font-bold text-slate-900">
                    Lupa Kata Sandi
                  </h1>
                  <p className="mt-1 text-sm text-slate-500">
                    Masukkan email yang terdaftar untuk menerima tautan pengaturan
                    ulang kata sandi.
                  </p>
                </div>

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

                  <Button type="submit" className="w-full" disabled={isSubmitting}>
                    {isSubmitting ? 'Mengirim Tautan...' : 'Kirim Tautan Reset'}
                  </Button>
                </form>

                <div className="text-center">
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Kembali ke Halaman Masuk
                  </Link>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
