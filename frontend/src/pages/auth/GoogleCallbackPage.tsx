import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '@/api/auth.api';
import { useAuthStore } from '@/stores/auth.store';
import { Button } from '@/components/ui/button';

export function GoogleCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setTokens, setSession, logout } = useAuthStore();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const accessToken = searchParams.get('accessToken');
    const refreshToken = searchParams.get('refreshToken');

    if (!accessToken || !refreshToken) {
      setFailed(true);
      return;
    }

    let cancelled = false;

    const finalize = async () => {
      try {
        setTokens(accessToken, refreshToken);
        const user = await authApi.getMe();
        if (cancelled) return;
        setSession({ user, accessToken, refreshToken });
        toast.success(`Berhasil masuk sebagai ${user.name}`);
        navigate('/dashboard', { replace: true });
      } catch {
        if (cancelled) return;
        logout();
        setFailed(true);
      }
    };

    finalize();
    return () => {
      cancelled = true;
    };
  }, [searchParams, setTokens, setSession, logout, navigate]);

  if (failed) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-lg font-bold text-slate-900">
          Gagal Memproses Login Google
        </h1>
        <p className="mt-1 text-sm text-slate-500 max-w-sm">
          Token autentikasi tidak ditemukan atau sudah kedaluwarsa.
        </p>
        <Button className="mt-6" onClick={() => navigate('/login', { replace: true })}>
          Kembali ke Halaman Masuk
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <Loader2 className="h-9 w-9 animate-spin text-cyan-600" />
      <p className="mt-4 text-sm font-semibold text-slate-700">
        Menyelesaikan autentikasi Google Anda...
      </p>
    </div>
  );
}
