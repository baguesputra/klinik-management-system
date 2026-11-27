import type * as React from 'react';
import { ShieldCheck, Sparkles, Stethoscope } from 'lucide-react';
import { ClinicLogo } from '@/components/shared/ClinicLogo';

interface AuthShellProps {
  children: React.ReactNode;
}

/**
 * Shared split-screen layout for Login, Register, Forgot Password, and Reset Password
 * ensuring a consistent clinical product identity.
 */
export function AuthShell({ children }: AuthShellProps) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[var(--surface-canvas)]">
      {/* Left Branding Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-800 to-cyan-950 p-12 text-white relative overflow-hidden">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -left-16 bottom-12 h-72 w-72 rounded-full bg-teal-400/10 blur-3xl" />

        <div className="relative z-10">
          <ClinicLogo dark />
        </div>

        <div className="relative z-10 space-y-6 max-w-lg">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-semibold text-cyan-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Terintegrasi Penuh: Poli, Farmasi &amp; Kasir
          </div>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Kelola Operasional Klinik Lebih Cepat, Presisi &amp; Modern.
          </h1>
          <p className="text-slate-300 leading-relaxed">
            Dari pendaftaran pasien dan pemanggilan antrean real-time, triage perawat,
            ruang konsultasi rekam medis digital, penyiapan resep farmasi, hingga kasir POS
            BPJS &amp; laporan keuangan.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
              <Stethoscope className="h-5 w-5 text-cyan-300" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold">Alur Klinis Terpadu</p>
              <p className="mt-1 text-xs text-slate-300">
                Rekam medis, tanda vital TTV, peringatan alergi &amp; resep elektronik.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
              <ShieldCheck className="h-5 w-5 text-emerald-300" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold">RBAC 7 Peran</p>
              <p className="mt-1 text-xs text-slate-300">
                Akses terukur untuk Super Admin, Admin, Perawat, Dokter, Apoteker, Kasir &amp; Pasien.
              </p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          &copy; {new Date().getFullYear()} Klinik Management System. Seluruh layanan operasional klinik lokal Indonesia.
        </p>
      </div>

      {/* Right Form Container */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex justify-center">
            <ClinicLogo />
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
