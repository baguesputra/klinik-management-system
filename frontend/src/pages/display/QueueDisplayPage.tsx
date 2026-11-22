import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  Clock,
  Maximize2,
  Minimize2,
  Pill,
  Radio,
  Sparkles,
  Stethoscope,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { queueDisplayApi } from '@/api/queueDisplay.api';
import { ClinicLogo } from '@/components/shared/ClinicLogo';
import { queueAnnouncer } from '@/lib/queueAudio';
import { cn } from '@/lib/utils';
import type {
  QueueDisplaySnapshot,
  QueueDisplayStreamUpdate,
} from '@/types/api';

type DisplayMode = 'all' | 'poli' | 'pharmacy';

export function QueueDisplayPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const initialModeParam = searchParams.get('mode');
  const initialMode: DisplayMode =
    initialModeParam === 'poli' || initialModeParam === 'pharmacy'
      ? initialModeParam
      : 'all';
  const initialPoli = searchParams.get('poli')?.toUpperCase() || 'ALL';

  const [viewMode, setViewMode] = useState<DisplayMode>(initialMode);
  const [selectedPoli, setSelectedPoli] = useState<string>(initialPoli);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const [snapshot, setSnapshot] = useState<QueueDisplaySnapshot | null>(null);
  const [sseConnected, setSseConnected] = useState<boolean>(false);
  const [spotlightPulse, setSpotlightPulse] = useState<boolean>(false);
  const [lastRecallTag, setLastRecallTag] = useState<boolean>(false);
  const [now, setNow] = useState<Date>(() => new Date());

  const soundEnabledRef = useRef(soundEnabled);
  const viewModeRef = useRef(viewMode);
  const pulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  // Live clock (every 1s)
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Track browser fullscreen state
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      queueAnnouncer.cancelAll();
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    };
  }, []);

  // SSE subscription + initial HTTP snapshot
  useEffect(() => {
    let active = true;

    queueDisplayApi
      .getSnapshot({ poli: selectedPoli })
      .then((data) => {
        if (active) setSnapshot(data);
      })
      .catch(() => {
        // Fallback polling akan mengambil alih jika initial request gagal
      });

    const streamUrl = queueDisplayApi.getStreamUrl({ poli: selectedPoli });
    const es = new EventSource(streamUrl);

    const triggerSpotlightHighlight = (isRecall: boolean) => {
      setSpotlightPulse(true);
      setLastRecallTag(isRecall);
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = window.setTimeout(() => {
        setSpotlightPulse(false);
        setLastRecallTag(false);
      }, 7000);
    };

    es.onopen = () => {
      if (active) setSseConnected(true);
    };

    es.addEventListener('snapshot', (evt) => {
      if (!active) return;
      try {
        const data = JSON.parse((evt as MessageEvent).data) as QueueDisplaySnapshot;
        setSnapshot(data);
        setSseConnected(true);
      } catch {
        // Abaikan payload malformed
      }
    });

    es.addEventListener('update', (evt) => {
      if (!active) return;
      try {
        const parsed = JSON.parse(
          (evt as MessageEvent).data
        ) as QueueDisplayStreamUpdate;
        setSnapshot(parsed.snapshot);
        setSseConnected(true);

        const trigger = parsed.trigger;
        if (trigger?.callEvent && viewModeRef.current !== 'pharmacy') {
          triggerSpotlightHighlight(Boolean(trigger.callEvent.isRecall));
          if (soundEnabledRef.current) {
            void queueAnnouncer.announceCall(trigger.callEvent);
          }
        } else if (trigger?.pharmacyEvent && viewModeRef.current !== 'poli') {
          if (soundEnabledRef.current) {
            void queueAnnouncer.announcePharmacyReady(trigger.pharmacyEvent);
          }
        }
      } catch {
        // Abaikan payload malformed
      }
    });

    es.onerror = () => {
      if (active) setSseConnected(false);
    };

    return () => {
      active = false;
      es.close();
    };
  }, [selectedPoli]);

  // Fallback HTTP polling every 15s only while SSE disconnected
  useEffect(() => {
    if (sseConnected) return;
    const id = window.setInterval(() => {
      queueDisplayApi
        .getSnapshot({ poli: selectedPoli })
        .then(setSnapshot)
        .catch(() => {});
    }, 15_000);
    return () => window.clearInterval(id);
  }, [sseConnected, selectedPoli]);

  const handleModeChange = (nextMode: DisplayMode) => {
    setViewMode(nextMode);
    const nextParams = new URLSearchParams(searchParams);
    if (nextMode === 'all') nextParams.delete('mode');
    else nextParams.set('mode', nextMode);
    setSearchParams(nextParams, { replace: true });
  };

  const handlePoliChange = (nextPoli: string) => {
    setSelectedPoli(nextPoli);
    const nextParams = new URLSearchParams(searchParams);
    if (nextPoli === 'ALL') nextParams.delete('poli');
    else nextParams.set('poli', nextPoli);
    setSearchParams(nextParams, { replace: true });
  };

  const handleUnlockAudio = async (enterFullscreen = false) => {
    const ok = await queueAnnouncer.unlock();
    setAudioUnlocked(ok);
    if (soundEnabled) {
      queueAnnouncer.testAnnouncement();
    }
    if (enterFullscreen && !document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        // Fullscreen opsional bila diblokir browser
      }
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Abaikan jika browser menolak fullscreen
    }
  };

  const formattedTime = useMemo(
    () =>
      now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }),
    [now]
  );

  const formattedDate = useMemo(
    () =>
      now.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    [now]
  );

  const spotlight = snapshot?.currentSpotlight ?? null;
  const activeCalls = snapshot?.activeCalls ?? [];
  const upcomingQueue = snapshot?.upcomingQueue ?? [];
  const polis = snapshot?.polis ?? [];
  const availablePolis = snapshot?.availablePolis ?? [];
  const pharmacy = snapshot?.pharmacy ?? {
    waitingCount: 0,
    processing: [],
    readyForPickup: [],
  };
  const stats = snapshot?.stats ?? {
    totalToday: 0,
    waitingTotal: 0,
    calledTotal: 0,
    completedTotal: 0,
  };
  const runningText = (snapshot?.runningText ?? []).join('   •   ');

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-950 text-slate-50 select-none">
      {/* Top Bar */}
      <header className="shrink-0 border-b border-slate-800/90 bg-slate-900/90 px-4 lg:px-7 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 min-w-0">
          <ClinicLogo dark />
          <div className="hidden sm:block h-7 w-px bg-slate-800" />
          <div className="min-w-0 hidden md:block">
            <p className="text-sm font-bold text-slate-100 truncate">
              {snapshot?.clinicName ?? 'Klinik Pratama Sehat Sentosa'}
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 font-semibold',
                  sseConnected ? 'text-emerald-400' : 'text-amber-400'
                )}
              >
                <span
                  className={cn(
                    'h-2 w-2 rounded-full',
                    sseConnected
                      ? 'bg-emerald-400 animate-pulse'
                      : 'bg-amber-400'
                  )}
                />
                {sseConnected ? 'LIVE STREAM' : 'RECONNECTING'}
              </span>
              <span>•</span>
              <span className="tabular-nums">
                {stats.totalToday} kunjungan hari ini
              </span>
            </div>
          </div>
        </div>

        {/* TV Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Selector */}
          <div className="inline-flex rounded-xl bg-slate-950/90 border border-slate-800 p-1 text-xs font-semibold">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'poli', label: 'Poli' },
                { id: 'pharmacy', label: 'Farmasi' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleModeChange(m.id)}
                className={cn(
                  'px-3 py-1.5 rounded-lg transition-colors cursor-pointer',
                  viewMode === m.id
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                )}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Poli Filter */}
          {viewMode !== 'pharmacy' && (
            <select
              value={selectedPoli}
              onChange={(e) => handlePoliChange(e.target.value)}
              aria-label="Filter Poli"
              className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
            >
              <option value="ALL">Semua Poli</option>
              {availablePolis.map((p) => (
                <option key={p.id} value={p.code}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next && !audioUnlocked) {
                void handleUnlockAudio(false);
              } else if (!next) {
                queueAnnouncer.cancelAll();
              }
            }}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
              soundEnabled
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
            )}
            title={soundEnabled ? 'Matikan suara panggilan' : 'Aktifkan suara panggilan'}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {soundEnabled ? 'Suara Aktif' : 'Suara Mati'}
            </span>
          </button>

          {/* Test Sound */}
          {soundEnabled && audioUnlocked && (
            <button
              type="button"
              onClick={() => queueAnnouncer.testAnnouncement()}
              className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <Radio className="h-3.5 w-3.5 text-cyan-400" />
              Tes
            </button>
          )}

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
            title={isFullscreen ? 'Keluar layar penuh' : 'Mode layar penuh TV'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>

          {/* Clock */}
          <div className="hidden lg:flex flex-col items-end pl-2 border-l border-slate-800">
            <span className="font-mono text-xl font-extrabold tracking-wider text-cyan-300 tabular-nums leading-none">
              {formattedTime}
            </span>
            <span className="text-[11px] text-slate-400 mt-1">
              {formattedDate}
            </span>
          </div>
        </div>
      </header>

      {/* One-Click Audio Unlock Banner (Browser autoplay policy helper) */}
      {soundEnabled && !audioUnlocked && (
        <div className="shrink-0 bg-gradient-to-r from-cyan-950/90 via-slate-900 to-teal-950/90 border-b border-cyan-500/30 px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-cyan-100">
            <Volume2 className="h-4 w-4 text-cyan-400 shrink-0" />
            <span>
              Untuk menyalakan audio chime &amp; suara panggilan otomatis Bahasa
              Indonesia di browser TV, klik tombol aktivasi sekali.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleUnlockAudio(false)}
              className="rounded-lg bg-cyan-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
            >
              Aktifkan Suara TV
            </button>
            <button
              type="button"
              onClick={() => void handleUnlockAudio(true)}
              className="rounded-lg border border-cyan-400/50 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
            >
              Suara + Layar Penuh
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area (16:9 zero-scroll layout) */}
      <main className="flex-1 min-h-0 p-4 lg:p-6 overflow-hidden">
        {viewMode === 'pharmacy' ? (
          <PharmacyFocusView pharmacy={pharmacy} />
        ) : viewMode === 'poli' ? (
          <PoliFocusView
            spotlight={spotlight}
            activeCalls={activeCalls}
            polis={polis}
            upcomingQueue={upcomingQueue}
            spotlightPulse={spotlightPulse}
            lastRecallTag={lastRecallTag}
          />
        ) : (
          <CombinedDisplayView
            spotlight={spotlight}
            polis={polis}
            upcomingQueue={upcomingQueue}
            pharmacy={pharmacy}
            spotlightPulse={spotlightPulse}
            lastRecallTag={lastRecallTag}
          />
        )}
      </main>

      {/* Running Text Footer */}
      <footer className="shrink-0 h-11 border-t border-slate-800 bg-slate-900/95 flex items-center overflow-hidden">
        <div className="shrink-0 h-full px-4 bg-cyan-500 text-slate-950 font-extrabold text-xs tracking-wider uppercase flex items-center gap-1.5 z-10">
          <Sparkles className="h-3.5 w-3.5" />
          INFO KLINIK
        </div>
        <div className="flex-1 overflow-hidden relative">
          <div className="animate-queue-marquee text-sm font-medium text-slate-200">
            <span className="pr-16">{runningText}</span>
            <span className="pr-16" aria-hidden="true">
              {runningText}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

interface SpotlightPanelProps {
  spotlight: QueueDisplaySnapshot['currentSpotlight'];
  spotlightPulse: boolean;
  lastRecallTag: boolean;
}

function SpotlightHeroCard({
  spotlight,
  spotlightPulse,
  lastRecallTag,
}: SpotlightPanelProps) {
  const isTriage = spotlight?.callTarget === 'TRIAGE';

  return (
    <div
      className={cn(
        'relative rounded-3xl border p-6 lg:p-8 flex flex-col justify-between overflow-hidden transition-all duration-300',
        spotlight
          ? isTriage
            ? 'border-teal-400/50 bg-gradient-to-br from-slate-900 via-teal-950/60 to-slate-900'
            : 'border-cyan-400/50 bg-gradient-to-br from-slate-900 via-cyan-950/60 to-slate-900'
          : 'border-slate-800 bg-slate-900/80',
        spotlightPulse && 'ring-4 ring-cyan-400/70 shadow-2xl shadow-cyan-500/20'
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-cyan-300">
          <Activity
            className={cn('h-3.5 w-3.5', spotlight && 'animate-pulse')}
          />
          Sedang Dipanggil
        </div>
        {(lastRecallTag || (spotlight && spotlight.callCount > 1)) && (
          <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300">
            Panggilan Ulang #{spotlight?.callCount ?? 2}
          </span>
        )}
      </div>

      {spotlight ? (
        <div className="my-auto py-4 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <span
              className={cn(
                'font-mono text-6xl sm:text-7xl lg:text-8xl font-black tracking-tight tabular-nums leading-none',
                isTriage ? 'text-teal-300' : 'text-cyan-300'
              )}
            >
              {spotlight.displayCode}
            </span>
            {spotlight.isBpjs && (
              <span className="rounded-xl border border-indigo-400/40 bg-indigo-500/20 px-3 py-1 text-xs font-bold text-indigo-200">
                BPJS JKN
              </span>
            )}
          </div>

          <p className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight truncate">
            {spotlight.maskedName}
          </p>

          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                Silakan Menuju
              </p>
              <p
                className={cn(
                  'text-xl sm:text-2xl font-bold mt-0.5',
                  isTriage ? 'text-teal-300' : 'text-emerald-300'
                )}
              >
                {spotlight.targetLabel}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                Dokter Poli
              </p>
              <p className="text-base sm:text-lg font-semibold text-slate-200 mt-0.5">
                {spotlight.doctorName}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="my-auto py-10 text-center space-y-2">
          <p className="text-2xl sm:text-3xl font-bold text-slate-300">
            Belum Ada Panggilan Aktif
          </p>
          <p className="text-sm text-slate-400">
            Pasien yang sedang menunggu harap bersiap saat nomor antrean dipanggil.
          </p>
        </div>
      )}
    </div>
  );
}

function PoliCardGrid({ polis }: { polis: QueueDisplaySnapshot['polis'] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {polis.map((poli) => (
        <div
          key={poli.id}
          className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-slate-100 truncate">
              {poli.name}
            </span>
            <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-cyan-300 tabular-nums">
              {poli.prefix}
            </span>
          </div>

          <div className="my-3">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">
              Sedang Dilayani
            </p>
            <p className="font-mono text-3xl font-black text-cyan-300 tabular-nums mt-0.5">
              {poli.currentCall ? poli.currentCall.displayCode : '—'}
            </p>
            <p className="text-xs text-slate-300 truncate mt-0.5">
              {poli.currentCall
                ? `${poli.currentCall.maskedName} (${poli.currentCall.callTarget === 'TRIAGE' ? 'Triage' : 'Poli'})`
                : 'Belum ada panggilan'}
            </p>
          </div>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-800/80 text-slate-400">
            <span>
              Menunggu:{' '}
              <strong className="text-amber-300 tabular-nums">
                {poli.waitingCount}
              </strong>
            </span>
            <span>
              Berikut:{' '}
              <strong className="font-mono text-slate-200">
                {poli.nextWaiting ? poli.nextWaiting.displayCode : '—'}
              </strong>
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

function CombinedDisplayView({
  spotlight,
  polis,
  upcomingQueue,
  pharmacy,
  spotlightPulse,
  lastRecallTag,
}: {
  spotlight: QueueDisplaySnapshot['currentSpotlight'];
  polis: QueueDisplaySnapshot['polis'];
  upcomingQueue: QueueDisplaySnapshot['upcomingQueue'];
  pharmacy: QueueDisplaySnapshot['pharmacy'];
  spotlightPulse: boolean;
  lastRecallTag: boolean;
}) {
  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Hero Spotlight + Poli Cards */}
      <div className="lg:col-span-7 flex flex-col gap-5 min-h-0">
        <div className="flex-1 min-h-0 grid">
          <SpotlightHeroCard
            spotlight={spotlight}
            spotlightPulse={spotlightPulse}
            lastRecallTag={lastRecallTag}
          />
        </div>
        <div className="shrink-0">
          <PoliCardGrid polis={polis} />
        </div>
      </div>

      {/* Right: Antrean Berikutnya + Panel Farmasi */}
      <div className="lg:col-span-5 flex flex-col gap-5 min-h-0">
        {/* Antrean Berikutnya */}
        <section className="flex-1 min-h-0 rounded-3xl border border-slate-800 bg-slate-900/90 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3 shrink-0">
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Clock className="h-4 w-4 text-cyan-400" />
              Antrean Poli Berikutnya
            </h2>
            <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-bold text-cyan-300 tabular-nums">
              {upcomingQueue.length} menunggu
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
            {upcomingQueue.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                Tidak ada antrean menunggu saat ini.
              </div>
            ) : (
              upcomingQueue.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-slate-950/70 px-4 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xl font-black text-cyan-300 tabular-nums shrink-0">
                      {item.displayCode}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-100 truncate">
                        {item.maskedName}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {item.poliName} • {item.doctorName}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-semibold',
                      item.hasTriage
                        ? 'bg-teal-500/15 text-teal-300 border border-teal-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    )}
                  >
                    {item.hasTriage ? 'Siap Dokter' : 'Menunggu TTV'}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Panel Farmasi */}
        <section className="flex-1 min-h-0 rounded-3xl border border-slate-800 bg-slate-900/90 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3 shrink-0">
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Pill className="h-4 w-4 text-emerald-400" />
              Antrean Farmasi (Loket Obat)
            </h2>
            <span className="text-xs text-slate-400 tabular-nums">
              {pharmacy.waitingCount} resep antri
            </span>
          </div>

          <div className="flex-1 min-h-0 grid grid-cols-2 gap-3">
            {/* Siap Diambil */}
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/25 p-3 flex flex-col min-h-0">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300 mb-2 shrink-0 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Siap Diambil ({pharmacy.readyForPickup.length})
              </p>
              <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5">
                {pharmacy.readyForPickup.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">Belum ada</p>
                ) : (
                  pharmacy.readyForPickup.slice(0, 5).map((rx) => (
                    <div
                      key={rx.id}
                      className="rounded-xl bg-emerald-500/15 border border-emerald-500/25 px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-bold text-white truncate">
                        {rx.maskedName}
                      </span>
                      <span className="font-mono text-xs font-extrabold text-emerald-300 shrink-0">
                        {rx.displayCode}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Sedang Disiapkan */}
            <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-3 flex flex-col min-h-0">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2 shrink-0">
                Disiapkan ({pharmacy.processing.length})
              </p>
              <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5">
                {pharmacy.processing.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">Belum ada</p>
                ) : (
                  pharmacy.processing.slice(0, 5).map((rx) => (
                    <div
                      key={rx.id}
                      className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {rx.maskedName}
                      </span>
                      <span className="font-mono text-xs font-bold text-amber-300 shrink-0">
                        {rx.displayCode}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function PoliFocusView({
  spotlight,
  activeCalls,
  polis,
  upcomingQueue,
  spotlightPulse,
  lastRecallTag,
}: {
  spotlight: QueueDisplaySnapshot['currentSpotlight'];
  activeCalls: QueueDisplaySnapshot['activeCalls'];
  polis: QueueDisplaySnapshot['polis'];
  upcomingQueue: QueueDisplaySnapshot['upcomingQueue'];
  spotlightPulse: boolean;
  lastRecallTag: boolean;
}) {
  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-6 flex flex-col gap-5 min-h-0">
        <div className="flex-1 min-h-0 grid">
          <SpotlightHeroCard
            spotlight={spotlight}
            spotlightPulse={spotlightPulse}
            lastRecallTag={lastRecallTag}
          />
        </div>

        <section className="rounded-3xl border border-slate-800 bg-slate-900/90 p-5 shrink-0">
          <h2 className="text-sm font-bold text-slate-200 mb-3 flex items-center gap-2">
            <Stethoscope className="h-4 w-4 text-cyan-400" />
            Panggilan Aktif Lainnya ({activeCalls.length})
          </h2>
          {activeCalls.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada panggilan aktif.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {activeCalls.slice(0, 6).map((call) => (
                <div
                  key={call.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                >
                  <p className="font-mono text-xl font-black text-cyan-300 tabular-nums">
                    {call.displayCode}
                  </p>
                  <p className="text-xs font-bold text-white truncate">
                    {call.maskedName}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {call.targetLabel}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="lg:col-span-6 flex flex-col gap-5 min-h-0">
        <PoliCardGrid polis={polis} />

        <section className="flex-1 min-h-0 rounded-3xl border border-slate-800 bg-slate-900/90 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3 shrink-0">
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Users className="h-4 w-4 text-cyan-400" />
              Daftar Antrean Menunggu
            </h2>
            <span className="rounded-full bg-slate-800 px-3 py-0.5 text-xs font-bold text-cyan-300 tabular-nums">
              {upcomingQueue.length} pasien
            </span>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start">
            {upcomingQueue.length === 0 ? (
              <p className="text-sm text-slate-500 col-span-full py-8 text-center">
                Tidak ada antrean menunggu.
              </p>
            ) : (
              upcomingQueue.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-800 bg-slate-950/80 p-3.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-2xl font-black text-cyan-300 tabular-nums">
                      {item.displayCode}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {item.maskedName}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {item.poliName}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'text-[11px] font-semibold px-2 py-0.5 rounded-lg shrink-0',
                      item.hasTriage
                        ? 'bg-teal-500/15 text-teal-300'
                        : 'bg-amber-500/15 text-amber-300'
                    )}
                  >
                    {item.hasTriage ? 'Siap' : 'Triage'}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function PharmacyFocusView({
  pharmacy,
}: {
  pharmacy: QueueDisplaySnapshot['pharmacy'];
}) {
  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Obat Siap Diambil */}
      <section className="lg:col-span-7 rounded-3xl border border-emerald-500/40 bg-gradient-to-br from-slate-900 via-emerald-950/35 to-slate-900 p-6 flex flex-col min-h-0">
        <div className="flex items-center justify-between mb-5 shrink-0">
          <h2 className="text-2xl font-extrabold text-emerald-300 flex items-center gap-2.5">
            <CheckCircle2 className="h-6 w-6" />
            Obat Siap Diambil di Loket Farmasi
          </h2>
          <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3.5 py-1 text-sm font-bold text-emerald-200 tabular-nums">
            {pharmacy.readyForPickup.length} resep
          </span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5 content-start">
          {pharmacy.readyForPickup.length === 0 ? (
            <div className="col-span-full py-16 text-center text-slate-400">
              Belum ada resep siap diambil saat ini.
            </div>
          ) : (
            pharmacy.readyForPickup.map((rx) => (
              <div
                key={rx.id}
                className="rounded-2xl border border-emerald-400/35 bg-slate-950/75 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xl font-extrabold text-white truncate">
                    {rx.maskedName}
                  </p>
                  <p className="text-xs text-emerald-300/90 mt-0.5">
                    {rx.poliName} • Siap Diambil
                  </p>
                </div>
                <span className="font-mono text-3xl font-black text-emerald-300 tabular-nums shrink-0">
                  {rx.displayCode}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Sedang Disiapkan */}
      <section className="lg:col-span-5 rounded-3xl border border-slate-800 bg-slate-900/90 p-6 flex flex-col min-h-0">
        <div className="flex items-center justify-between mb-4 shrink-0">
          <h2 className="text-xl font-bold text-amber-300 flex items-center gap-2">
            <Pill className="h-5 w-5" />
            Sedang Disiapkan / Diracik
          </h2>
          <span className="rounded-full bg-amber-500/15 border border-amber-400/30 px-3 py-1 text-xs font-bold text-amber-200 tabular-nums">
            {pharmacy.waitingCount} antrean baru
          </span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5">
          {pharmacy.processing.length === 0 ? (
            <div className="py-16 text-center text-slate-500 text-sm">
              Tidak ada resep sedang diracik saat ini.
            </div>
          ) : (
            pharmacy.processing.map((rx) => (
              <div
                key={rx.id}
                className="rounded-2xl border border-amber-500/30 bg-slate-950/70 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-lg font-bold text-white truncate">
                    {rx.maskedName}
                  </p>
                  <p className="text-xs text-slate-400">{rx.poliName}</p>
                </div>
                <span className="font-mono text-2xl font-black text-amber-300 tabular-nums shrink-0">
                  {rx.displayCode}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
