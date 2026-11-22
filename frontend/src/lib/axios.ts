import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/stores/auth.store';

export const API_URL = import.meta.env.VITE_API_URL || '/api/v1';
export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? '';

export const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let refreshPromise: Promise<string> | null = null;

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url ?? '';

    const isAuthPublicRoute =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/register') ||
      requestUrl.includes('/auth/refresh') ||
      requestUrl.includes('/auth/forgot-password') ||
      requestUrl.includes('/auth/reset-password');

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthPublicRoute
    ) {
      originalRequest._retry = true;
      const { refreshToken, setTokens, logout } = useAuthStore.getState();

      if (!refreshToken) {
        logout();
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }

      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post<{
              success: boolean;
              data: { accessToken: string; refreshToken: string };
            }>(`${API_URL}/auth/refresh`, { refreshToken })
            .then((res) => {
              const { accessToken: newAccess, refreshToken: newRefresh } =
                res.data.data;
              setTokens(newAccess, newRefresh);
              return newAccess;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const newAccessToken = await refreshPromise;
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshErr) {
        logout();
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
        return Promise.reject(refreshErr);
      }
    }

    return Promise.reject(error);
  }
);

interface ApiErrorPayload {
  message?: string;
  errors?: Record<string, string[]> | Array<{ medicine?: string; requested?: number; available?: number }>;
}

const KNOWN_MESSAGE_MAP: Array<[RegExp, string]> = [
  [/Invalid email or password/i, 'Email atau kata sandi salah.'],
  [/Account is deactivated/i, 'Akun Anda dinonaktifkan. Hubungi admin klinik.'],
  [/Email already registered/i, 'Email sudah terdaftar. Gunakan email lain.'],
  [/Too many login attempts/i, 'Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.'],
  [/Too many registration attempts/i, 'Terlalu banyak percobaan pendaftaran. Coba lagi nanti.'],
  [/Too many requests/i, 'Terlalu banyak permintaan. Mohon tunggu sebentar.'],
  [/Doctor does not practice on/i, 'Dokter tidak memiliki jadwal praktek di hari tersebut.'],
  [/already has an active appointment/i, 'Pasien sudah memiliki antrian aktif dengan dokter ini pada tanggal tersebut.'],
  [/Insufficient stock/i, 'Stok obat tidak mencukupi untuk jumlah yang diminta.'],
  [/License number already registered/i, 'Nomor SIP dokter sudah terdaftar.'],
  [/Medicine with this name already exists/i, 'Nama obat sudah ada dalam inventaris.'],
  [/Billing already exists/i, 'Tagihan untuk kunjungan ini sudah dibuat.'],
  [/Void request already pending/i, 'Pengajuan void untuk pembayaran ini sedang menunggu persetujuan.'],
  [/Insufficient permissions/i, 'Anda tidak memiliki hak akses untuk tindakan ini.'],
  [/Patient profile not found/i, 'Profil pasien belum tersedia.'],
  [/Patient profile already exists/i, 'Profil pasien sudah terdaftar.'],
];

export function getApiErrorMessage(err: unknown): string {
  if (!axios.isAxiosError(err)) {
    if (err instanceof Error) return err.message;
    return 'Terjadi kesalahan yang tidak diketahui.';
  }

  if (!err.response) {
    return 'Gagal terhubung ke server. Pastikan backend aktif dan koneksi stabil.';
  }

  if (err.response.status === 429) {
    return 'Permintaan terlalu cepat (batas laju tercapai). Tunggu beberapa saat lalu coba lagi.';
  }

  const data = err.response.data as ApiErrorPayload | undefined;
  const rawMessage = data?.message || '';

  for (const [pattern, idMessage] of KNOWN_MESSAGE_MAP) {
    if (pattern.test(rawMessage)) {
      return idMessage;
    }
  }

  if (data?.errors && !Array.isArray(data.errors)) {
    const fieldMessages = Object.values(data.errors).flat().filter(Boolean);
    if (fieldMessages.length > 0) {
      return fieldMessages.join(' ');
    }
  }

  if (data?.errors && Array.isArray(data.errors) && data.errors.length > 0) {
    const detail = data.errors
      .map((item) =>
        item.medicine
          ? `${item.medicine} (minta ${item.requested}, stok ${item.available})`
          : ''
      )
      .filter(Boolean)
      .join(', ');
    if (detail) return `Stok tidak mencukupi: ${detail}.`;
  }

  return rawMessage || 'Terjadi kesalahan saat memproses permintaan.';
}
