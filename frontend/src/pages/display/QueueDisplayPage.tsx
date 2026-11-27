import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Maximize2,
  Minimize2,
  Moon,
  Pill,
  Radio,
  SlidersHorizontal,
  Stethoscope,
  Sun,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { queueDisplayApi } from '@/api/queueDisplay.api';
import { queueAnnouncer } from '@/lib/queueAudio';
import { cn } from '@/lib/utils';
import type {
  QueueDisplaySnapshot,
  QueueDisplayStreamUpdate,
} from '@/types/api';

type DisplayMode = 'all' | 'poli' | 'pharmacy';
type DisplayTheme = 'light' | 'dark';

export function QueueDisplayPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const initialModeParam = searchParams.get('mode');
  const initialMode: DisplayMode =
    initialModeParam === 'poli' || initialModeParam === 'pharmacy'
      ? initialModeParam
      : 'all';
  const initialPoli = searchParams.get('poli')?.toUpperCase() || 'ALL';
  const initialTheme: DisplayTheme =
    searchParams.get('theme') === 'dark' ? 'dark' : 'light';

  const [viewMode, setViewMode] = useState<DisplayMode>(initialMode);
  const [selectedPoli, setSelectedPoli] = useState<string>(initialPoli);
  const [theme, setTheme] = useState<DisplayTheme>(initialTheme);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  const [snapshot, setSnapshot] = useState<QueueDisplaySnapshot | null>(null);
  const [sseConnected, setSseConnected] = useState<boolean>(false);
  const [spotlightPulse, setSpotlightPulse] = useState<boolean>(false);
  const [lastRecallTag, setLastRecallTag] = useState<boolean>(false);
  const [now, setNow] = useState<Date>(() => new Date());

  const soundEnabledRef = useRef(soundEnabled);
  const viewModeRef = useRef(viewMode);
  const pulseTimerRef = useRef<number | null>(null);
  const settingsRef = useRef<HTMLDivElement | null>(null);

  const isDark = theme === 'dark';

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

  // Close settings popover on outside click or Escape
  useEffect(() => {
    if (!settingsOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [settingsOpen]);

  // Cleanup audio & timers on unmount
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
        // Fallback polling mengambil alih jika initial request gagal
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
      }, 6000);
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

  const handleThemeChange = (nextTheme: DisplayTheme) => {
    setTheme(nextTheme);
    const nextParams = new URLSearchParams(searchParams);
    if (nextTheme === 'light') nextParams.delete('theme');
    else nextParams.set('theme', nextTheme);
    setSearchParams(nextParams, { replace: true });
  };

  const handleUnlockAudio = async (announceTest = false) => {
    const ok = await queueAnnouncer.unlock();
    setAudioUnlocked(ok);
    if (soundEnabled && announceTest) {
      queueAnnouncer.testAnnouncement();
    }
  };

  const handleAudioButtonClick = () => {
    if (soundEnabled && !audioUnlocked) {
      void handleUnlockAudio(true);
      return;
    }
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next && !audioUnlocked) {
      void handleUnlockAudio(true);
    } else if (!next) {
      queueAnnouncer.cancelAll();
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

  const timeParts = useMemo(() => {
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    return { hoursMin: `${hours}:${minutes}`, seconds };
  }, [now]);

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
    <div
      className={cn(
        'h-screen w-screen flex flex-col overflow-hidden select-none transition-colors duration-200',
        isDark ? 'bg-slate-950 text-slate-50' : 'bg-[var(--surface-canvas)] text-slate-900'
      )}
    >
      {/* Minimalist Clinical Header */}
      <header
        className={cn(
          'shrink-0 px-5 lg:px-8 py-3.5 flex items-center justify-between gap-4 border-b transition-colors',
          isDark
            ? 'bg-slate-900/90 border-slate-800/80'
            : 'bg-white/95 border-slate-200/80'
        )}
      >
        {/* Left: Single Unified Brand */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 shadow-xs">
            <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="currentColor">
              <rect x="10" y="3" width="4" height="18" rx="1.5" />
              <rect x="3" y="10" width="18" height="4" rx="1.5" />
            </svg>
          </div>
          <div className="min-w-0">
            <h1
              className={cn(
                'text-base sm:text-lg font-bold tracking-tight truncate',
                isDark ? 'text-white' : 'text-slate-900'
              )}
            >
              {snapshot?.clinicName ?? 'Klinik Pratama Sehat Sentosa'}
            </h1>
            <p
              className={cn(
                'text-xs flex items-center gap-2',
                isDark ? 'text-slate-400' : 'text-slate-500'
              )}
            >
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span
                  className={cn(
                    'h-2 w-2 rounded-full',
                    sseConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
                  )}
                />
                {sseConnected ? 'Aktif' : 'Menghubungkan...'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{stats.totalToday} kunjungan hari ini</span>
            </p>
          </div>
        </div>

        {/* Right: Quiet Clock + 3 Discreet Controls */}
        <div className="flex items-center gap-3 sm:gap-5 shrink-0">
          {/* Clock & Date */}
          <div className="hidden sm:flex flex-col items-end">
            <div className="flex items-baseline gap-1 leading-none tabular-nums">
              <span
                className={cn(
                  'font-mono text-2xl font-bold tracking-tight',
                  isDark ? 'text-white' : 'text-slate-900'
                )}
              >
                {timeParts.hoursMin}
              </span>
              <span
                className={cn(
                  'font-mono text-sm font-semibold',
                  isDark ? 'text-slate-400' : 'text-slate-400'
                )}
              >
                :{timeParts.seconds}
              </span>
            </div>
            <span
              className={cn(
                'text-[11px] font-medium mt-1',
                isDark ? 'text-slate-400' : 'text-slate-500'
              )}
            >
              {formattedDate}
            </span>
          </div>

          <div
            className={cn(
              'hidden sm:block h-8 w-px',
              isDark ? 'bg-slate-800' : 'bg-slate-200'
            )}
          />

          <div className="flex items-center gap-1.5">
            {/* Compact Audio Trigger / Toggle */}
            <button
              type="button"
              onClick={handleAudioButtonClick}
              title={
                soundEnabled && !audioUnlocked
                  ? 'Aktifkan suara panggilan TV'
                  : soundEnabled
                    ? 'Matikan suara panggilan'
                    : 'Nyalakan suara panggilan'
              }
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer',
                soundEnabled && !audioUnlocked
                  ? isDark
                    ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40 hover:bg-teal-500/30'
                    : 'bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100/80'
                  : soundEnabled
                    ? isDark
                      ? 'text-slate-300 hover:bg-slate-800'
                      : 'text-slate-600 hover:bg-slate-100'
                    : isDark
                      ? 'text-slate-500 hover:bg-slate-800'
                      : 'text-slate-400 hover:bg-slate-100'
              )}
            >
              {soundEnabled && !audioUnlocked && (
                <span className="h-2 w-2 rounded-full bg-teal-500 animate-pulse" />
              )}
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
              {soundEnabled && !audioUnlocked && (
                <span className="hidden md:inline">Aktifkan Suara</span>
              )}
            </button>

            {/* Discreet Display Settings Popover */}
            <div className="relative" ref={settingsRef}>
              <button
                type="button"
                onClick={() => setSettingsOpen((prev) => !prev)}
                aria-label="Pengaturan Tampilan TV"
                title="Pengaturan Tampilan"
                className={cn(
                  'inline-flex items-center justify-center rounded-xl p-2 transition-colors cursor-pointer',
                  settingsOpen
                    ? isDark
                      ? 'bg-slate-800 text-white'
                      : 'bg-slate-100 text-slate-900'
                    : isDark
                      ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                )}
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>

              {settingsOpen && (
                <div
                  className={cn(
                    'absolute right-0 mt-2 w-72 rounded-2xl border p-4 shadow-xl z-50 space-y-4',
                    isDark
                      ? 'bg-slate-900 border-slate-800 text-slate-100'
                      : 'bg-white border-slate-200 text-slate-800'
                  )}
                >
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Mode Layar
                    </p>
                    <div
                      className={cn(
                        'grid grid-cols-3 gap-1 rounded-xl p-1 text-xs font-semibold',
                        isDark ? 'bg-slate-950' : 'bg-slate-100'
                      )}
                    >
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
                            'rounded-lg py-1.5 transition-colors cursor-pointer',
                            viewMode === m.id
                              ? isDark
                                ? 'bg-cyan-500 text-slate-950 font-bold'
                                : 'bg-white text-slate-900 shadow-xs'
                              : isDark
                                ? 'text-slate-400 hover:text-white'
                                : 'text-slate-500 hover:text-slate-900'
                          )}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {viewMode !== 'pharmacy' && (
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                        Filter Poli
                      </p>
                      <select
                        value={selectedPoli}
                        onChange={(e) => handlePoliChange(e.target.value)}
                        aria-label="Filter Poli"
                        className={cn(
                          'w-full rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer',
                          isDark
                            ? 'border-slate-700 bg-slate-950 text-slate-100'
                            : 'border-slate-200 bg-slate-50 text-slate-800'
                        )}
                      >
                        <option value="ALL">Semua Poli</option>
                        {availablePolis.map((p) => (
                          <option key={p.id} value={p.code}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Tema Tampilan
                    </p>
                    <div
                      className={cn(
                        'grid grid-cols-2 gap-1.5 rounded-xl p-1 text-xs font-semibold',
                        isDark ? 'bg-slate-950' : 'bg-slate-100'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handleThemeChange('light')}
                        className={cn(
                          'flex items-center justify-center gap-1.5 rounded-lg py-1.5 transition-colors cursor-pointer',
                          !isDark
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-400 hover:text-white'
                        )}
                      >
                        <Sun className="h-3.5 w-3.5" />
                        Clean Light
                      </button>
                      <button
                        type="button"
                        onClick={() => handleThemeChange('dark')}
                        className={cn(
                          'flex items-center justify-center gap-1.5 rounded-lg py-1.5 transition-colors cursor-pointer',
                          isDark
                            ? 'bg-slate-800 text-white shadow-xs'
                            : 'text-slate-500 hover:text-slate-900'
                        )}
                      >
                        <Moon className="h-3.5 w-3.5" />
                        Dark
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSoundEnabled(true);
                      void handleUnlockAudio(true);
                    }}
                    className={cn(
                      'w-full flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer',
                      isDark
                        ? 'border-slate-700 bg-slate-800/70 text-cyan-300 hover:bg-slate-800'
                        : 'border-slate-200 bg-slate-50 text-teal-700 hover:bg-slate-100'
                    )}
                  >
                    <Radio className="h-3.5 w-3.5" />
                    Tes Suara Panggilan
                  </button>
                </div>
              )}
            </div>

            {/* Fullscreen Toggle */}
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh TV'}
              aria-label="Layar penuh TV"
              className={cn(
                'inline-flex items-center justify-center rounded-xl p-2 transition-colors cursor-pointer',
                isDark
                  ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
              )}
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area (16:9 zero-scroll layout) */}
      <main className="flex-1 min-h-0 p-4 lg:p-6 overflow-hidden">
        {viewMode === 'pharmacy' ? (
          <PharmacyFocusView pharmacy={pharmacy} isDark={isDark} />
        ) : viewMode === 'poli' ? (
          <PoliFocusView
            spotlight={spotlight}
            activeCalls={activeCalls}
            polis={polis}
            upcomingQueue={upcomingQueue}
            spotlightPulse={spotlightPulse}
            lastRecallTag={lastRecallTag}
            isDark={isDark}
          />
        ) : (
          <CombinedDisplayView
            spotlight={spotlight}
            polis={polis}
            upcomingQueue={upcomingQueue}
            pharmacy={pharmacy}
            spotlightPulse={spotlightPulse}
            lastRecallTag={lastRecallTag}
            isDark={isDark}
          />
        )}
      </main>

      {/* Minimalist Running Text Footer */}
      <footer
        className={cn(
          'shrink-0 h-11 border-t flex items-center gap-3 overflow-hidden transition-colors',
          isDark
            ? 'bg-slate-900/95 border-slate-800'
            : 'bg-white border-slate-200/80'
        )}
      >
        <div
          className={cn(
            'shrink-0 ml-4 lg:ml-6 rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide',
            isDark ? 'bg-cyan-500 text-slate-950 font-bold' : 'bg-teal-600 text-white'
          )}
        >
          Informasi
        </div>
        <div className="flex-1 overflow-hidden relative">
          <div
            className={cn(
              'animate-queue-marquee text-sm font-medium',
              isDark ? 'text-slate-300' : 'text-slate-600'
            )}
          >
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
  isDark: boolean;
}

function SpotlightHeroCard({
  spotlight,
  spotlightPulse,
  lastRecallTag,
  isDark,
}: SpotlightPanelProps) {
  const isTriage = spotlight?.callTarget === 'TRIAGE';

  return (
    <div
      className={cn(
        'relative rounded-3xl border flex flex-col overflow-hidden transition-all duration-300',
        isDark
          ? 'bg-slate-900 border-slate-800'
          : 'bg-white border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)]',
        spotlightPulse &&
          (isDark
            ? 'ring-2 ring-cyan-400/55 shadow-lg shadow-cyan-950/50'
            : 'ring-2 ring-teal-500/40 shadow-lg shadow-slate-900/5')
      )}
    >
      {/* Crisp Minimal Top Accent Stripe */}
      <div
        className={cn(
          'h-1.5 w-full shrink-0',
          !spotlight
            ? isDark
              ? 'bg-slate-800'
              : 'bg-slate-200'
            : isTriage
              ? 'bg-teal-600'
              : 'bg-cyan-600'
        )}
      />

      <div
        aria-live="polite"
        aria-atomic="true"
        className="flex-1 p-6 lg:p-8 flex flex-col justify-between min-h-0"
      >
        {/* Eyebrow */}
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                spotlight
                  ? isTriage
                    ? 'bg-teal-500 animate-pulse'
                    : 'bg-cyan-500 animate-pulse'
                  : 'bg-slate-300'
              )}
            />
            Nomor Antrean Dipanggil
          </div>

          {(lastRecallTag || (spotlight && spotlight.callCount > 1)) && (
            <span
              className={cn(
                'rounded-full px-3 py-1 text-xs font-semibold',
                isDark
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  : 'bg-amber-50 text-amber-700 border border-amber-200/80'
              )}
            >
              Panggilan Ulang #{spotlight?.callCount ?? 2}
            </span>
          )}
        </div>

        {spotlight ? (
          <>
            {/* Giant Clean Code + Masked Name */}
            <div className="my-auto py-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span
                  className={cn(
                    'font-mono text-7xl xl:text-[6.5rem] font-extrabold tracking-tight tabular-nums leading-none',
                    isDark
                      ? isTriage
                        ? 'text-teal-300'
                        : 'text-cyan-300'
                      : isTriage
                        ? 'text-teal-700'
                        : 'text-cyan-700'
                  )}
                >
                  {spotlight.displayCode}
                </span>

                {spotlight.isBpjs && (
                  <span
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-semibold',
                      isDark
                        ? 'bg-indigo-500/15 text-indigo-300'
                        : 'bg-slate-100 text-slate-600'
                    )}
                  >
                    BPJS JKN
                  </span>
                )}
              </div>

              <p
                className={cn(
                  'text-3xl sm:text-4xl xl:text-5xl font-bold tracking-tight truncate',
                  isDark ? 'text-white' : 'text-slate-900'
                )}
              >
                {spotlight.maskedName}
              </p>
            </div>

            {/* Soft Tinted Destination Strip */}
            <div
              className={cn(
                'rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3',
                isDark
                  ? isTriage
                    ? 'bg-teal-950/50'
                    : 'bg-cyan-950/50'
                  : isTriage
                    ? 'bg-teal-50/80'
                    : 'bg-cyan-50/80'
              )}
            >
              <div>
                <p
                  className={cn(
                    'text-[11px] font-semibold uppercase tracking-wider',
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  )}
                >
                  Silakan Menuju
                </p>
                <p
                  className={cn(
                    'text-xl sm:text-2xl font-bold mt-0.5',
                    isDark
                      ? isTriage
                        ? 'text-teal-300'
                        : 'text-cyan-300'
                      : isTriage
                        ? 'text-teal-800'
                        : 'text-cyan-800'
                  )}
                >
                  {spotlight.targetLabel}
                </p>
              </div>
              <div className="text-right">
                <p
                  className={cn(
                    'text-[11px] font-semibold uppercase tracking-wider',
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  )}
                >
                  Dokter Poli
                </p>
                <p
                  className={cn(
                    'text-base sm:text-lg font-semibold mt-0.5',
                    isDark ? 'text-slate-100' : 'text-slate-800'
                  )}
                >
                  {spotlight.doctorName}
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="my-auto py-8 text-center space-y-2">
            <p
              className={cn(
                'text-2xl sm:text-3xl font-semibold',
                isDark ? 'text-slate-200' : 'text-slate-700'
              )}
            >
              Belum Ada Panggilan Aktif
            </p>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              Pasien yang sedang menunggu silakan bersiap ketika nomor antrean dipanggil ke ruang pemeriksaan.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function PoliCardGrid({
  polis,
  isDark,
}: {
  polis: QueueDisplaySnapshot['polis'];
  isDark: boolean;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
      {polis.map((poli) => {
        const hasActiveCall = Boolean(poli.currentCall);
        return (
          <div
            key={poli.id}
            className={cn(
              'rounded-2xl border p-4 flex flex-col justify-between transition-colors',
              isDark
                ? 'border-slate-800 bg-slate-900'
                : 'border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  'text-sm font-semibold truncate',
                  isDark ? 'text-slate-200' : 'text-slate-700'
                )}
              >
                {poli.name}
              </span>
              <span
                className={cn(
                  'h-2 w-2 rounded-full shrink-0',
                  hasActiveCall
                    ? 'bg-teal-500 animate-pulse'
                    : isDark
                      ? 'bg-slate-700'
                      : 'bg-slate-200'
                )}
              />
            </div>

            <div className="my-2.5">
              <p
                className={cn(
                  'font-mono text-3xl font-extrabold tabular-nums tracking-tight',
                  hasActiveCall
                    ? isDark
                      ? 'text-cyan-300'
                      : 'text-teal-700'
                    : isDark
                      ? 'text-slate-600'
                      : 'text-slate-300'
                )}
              >
                {poli.currentCall ? poli.currentCall.displayCode : '—'}
              </p>
              <p
                className={cn(
                  'text-xs truncate mt-0.5 font-medium',
                  isDark ? 'text-slate-400' : 'text-slate-500'
                )}
              >
                {poli.currentCall
                  ? `${poli.currentCall.maskedName} · ${poli.currentCall.callTarget === 'TRIAGE' ? 'Triage' : 'Poli'}`
                  : 'Menunggu antrean'}
              </p>
            </div>

            <p
              className={cn(
                'text-xs pt-2.5 border-t tabular-nums',
                isDark
                  ? 'border-slate-800 text-slate-400'
                  : 'border-slate-100 text-slate-500'
              )}
            >
              <strong
                className={isDark ? 'text-slate-200' : 'text-slate-800'}
              >
                {poli.waitingCount}
              </strong>{' '}
              menunggu · Berikut:{' '}
              <strong
                className={cn(
                  'font-mono',
                  isDark ? 'text-slate-200' : 'text-slate-800'
                )}
              >
                {poli.nextWaiting ? poli.nextWaiting.displayCode : '—'}
              </strong>
            </p>
          </div>
        );
      })}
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
  isDark,
}: {
  spotlight: QueueDisplaySnapshot['currentSpotlight'];
  polis: QueueDisplaySnapshot['polis'];
  upcomingQueue: QueueDisplaySnapshot['upcomingQueue'];
  pharmacy: QueueDisplaySnapshot['pharmacy'];
  spotlightPulse: boolean;
  lastRecallTag: boolean;
  isDark: boolean;
}) {
  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Hero Spotlight + Minimal Poli Row */}
      <div className="lg:col-span-7 flex flex-col gap-5 min-h-0">
        <div className="flex-1 min-h-0 grid">
          <SpotlightHeroCard
            spotlight={spotlight}
            spotlightPulse={spotlightPulse}
            lastRecallTag={lastRecallTag}
            isDark={isDark}
          />
        </div>
        <div className="shrink-0">
          <PoliCardGrid polis={polis} isDark={isDark} />
        </div>
      </div>

      {/* Right: Antrean Berikutnya (Hairline List) + Loket Farmasi */}
      <div className="lg:col-span-5 flex flex-col gap-5 min-h-0">
        {/* Antrean Berikutnya */}
        <section
          className={cn(
            'flex-1 min-h-0 rounded-3xl border flex flex-col overflow-hidden',
            isDark
              ? 'border-slate-800 bg-slate-900'
              : 'border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
          )}
        >
          <div
            className={cn(
              'px-5 py-3.5 border-b flex items-center justify-between shrink-0',
              isDark ? 'border-slate-800' : 'border-slate-100'
            )}
          >
            <h2
              className={cn(
                'text-sm font-bold flex items-center gap-2',
                isDark ? 'text-slate-100' : 'text-slate-800'
              )}
            >
              <Clock className="h-4 w-4 text-teal-600" />
              Antrean Berikutnya
            </h2>
            <span
              className={cn(
                'text-xs font-semibold tabular-nums',
                isDark ? 'text-slate-400' : 'text-slate-500'
              )}
            >
              {upcomingQueue.length} menunggu
            </span>
          </div>

          <div
            className={cn(
              'flex-1 min-h-0 overflow-y-auto divide-y',
              isDark ? 'divide-slate-800/80' : 'divide-slate-100'
            )}
          >
            {upcomingQueue.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Tidak ada antrean menunggu saat ini.
              </div>
            ) : (
              upcomingQueue.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="px-5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={cn(
                        'font-mono text-xl font-extrabold tabular-nums shrink-0',
                        isDark ? 'text-cyan-300' : 'text-teal-700'
                      )}
                    >
                      {item.displayCode}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={cn(
                          'text-sm font-semibold truncate',
                          isDark ? 'text-white' : 'text-slate-900'
                        )}
                      >
                        {item.maskedName}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {item.poliName} · {item.doctorName}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium shrink-0 text-slate-500">
                    <span
                      className={cn(
                        'h-2 w-2 rounded-full',
                        item.hasTriage ? 'bg-emerald-500' : 'bg-amber-400'
                      )}
                    />
                    <span className={isDark ? 'text-slate-300' : 'text-slate-600'}>
                      {item.hasTriage ? 'Siap Dokter' : 'Triage'}
                    </span>
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Panel Farmasi */}
        <section
          className={cn(
            'flex-1 min-h-0 rounded-3xl border p-5 flex flex-col',
            isDark
              ? 'border-slate-800 bg-slate-900'
              : 'border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
          )}
        >
          <div className="flex items-center justify-between mb-3.5 shrink-0">
            <h2
              className={cn(
                'text-sm font-bold flex items-center gap-2',
                isDark ? 'text-slate-100' : 'text-slate-800'
              )}
            >
              <Pill className="h-4 w-4 text-emerald-600" />
              Loket Farmasi
            </h2>
            <span className="text-xs font-medium text-slate-400 tabular-nums">
              {pharmacy.waitingCount} antrean resep
            </span>
          </div>

          <div className="flex-1 min-h-0 grid grid-cols-2 gap-3.5">
            {/* Siap Diambil */}
            <div className="flex flex-col min-h-0">
              <p
                className={cn(
                  'text-[11px] font-bold uppercase tracking-wider mb-2 shrink-0 flex items-center gap-1.5',
                  isDark ? 'text-emerald-300' : 'text-emerald-700'
                )}
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Siap Diambil ({pharmacy.readyForPickup.length})
              </p>
              <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
                {pharmacy.readyForPickup.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3">Belum ada</p>
                ) : (
                  pharmacy.readyForPickup.slice(0, 5).map((rx) => (
                    <div
                      key={rx.id}
                      className={cn(
                        'rounded-xl px-3 py-2 flex items-center justify-between gap-2',
                        isDark
                          ? 'bg-emerald-500/15 text-emerald-100'
                          : 'bg-emerald-50/85 text-slate-800'
                      )}
                    >
                      <span className="text-xs font-semibold truncate">
                        {rx.maskedName}
                      </span>
                      <span
                        className={cn(
                          'font-mono text-xs font-bold shrink-0',
                          isDark ? 'text-emerald-300' : 'text-emerald-700'
                        )}
                      >
                        {rx.displayCode}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Sedang Disiapkan */}
            <div className="flex flex-col min-h-0">
              <p
                className={cn(
                  'text-[11px] font-bold uppercase tracking-wider mb-2 shrink-0 flex items-center gap-1.5',
                  isDark ? 'text-amber-300' : 'text-slate-500'
                )}
              >
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                Disiapkan ({pharmacy.processing.length})
              </p>
              <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
                {pharmacy.processing.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3">Belum ada</p>
                ) : (
                  pharmacy.processing.slice(0, 5).map((rx) => (
                    <div
                      key={rx.id}
                      className={cn(
                        'rounded-xl px-3 py-2 flex items-center justify-between gap-2',
                        isDark
                          ? 'bg-slate-800/80 text-slate-200'
                          : 'bg-slate-50 text-slate-700'
                      )}
                    >
                      <span className="text-xs font-semibold truncate">
                        {rx.maskedName}
                      </span>
                      <span
                        className={cn(
                          'font-mono text-xs font-bold shrink-0',
                          isDark ? 'text-amber-300' : 'text-slate-600'
                        )}
                      >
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
  isDark,
}: {
  spotlight: QueueDisplaySnapshot['currentSpotlight'];
  activeCalls: QueueDisplaySnapshot['activeCalls'];
  polis: QueueDisplaySnapshot['polis'];
  upcomingQueue: QueueDisplaySnapshot['upcomingQueue'];
  spotlightPulse: boolean;
  lastRecallTag: boolean;
  isDark: boolean;
}) {
  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-6 flex flex-col gap-5 min-h-0">
        <div className="flex-1 min-h-0 grid">
          <SpotlightHeroCard
            spotlight={spotlight}
            spotlightPulse={spotlightPulse}
            lastRecallTag={lastRecallTag}
            isDark={isDark}
          />
        </div>

        <section
          className={cn(
            'rounded-3xl border p-5 shrink-0',
            isDark
              ? 'border-slate-800 bg-slate-900'
              : 'border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
          )}
        >
          <h2
            className={cn(
              'text-sm font-bold mb-3 flex items-center gap-2',
              isDark ? 'text-slate-200' : 'text-slate-700'
            )}
          >
            <Stethoscope className="h-4 w-4 text-teal-600" />
            Panggilan Aktif Lainnya ({activeCalls.length})
          </h2>
          {activeCalls.length === 0 ? (
            <p className="text-xs text-slate-400">Belum ada panggilan aktif.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {activeCalls.slice(0, 6).map((call) => (
                <div
                  key={call.id}
                  className={cn(
                    'rounded-2xl p-3',
                    isDark ? 'bg-slate-950/70' : 'bg-slate-50'
                  )}
                >
                  <p
                    className={cn(
                      'font-mono text-xl font-extrabold tabular-nums',
                      isDark ? 'text-cyan-300' : 'text-teal-700'
                    )}
                  >
                    {call.displayCode}
                  </p>
                  <p
                    className={cn(
                      'text-xs font-semibold truncate mt-0.5',
                      isDark ? 'text-white' : 'text-slate-900'
                    )}
                  >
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
        <PoliCardGrid polis={polis} isDark={isDark} />

        <section
          className={cn(
            'flex-1 min-h-0 rounded-3xl border flex flex-col overflow-hidden',
            isDark
              ? 'border-slate-800 bg-slate-900'
              : 'border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
          )}
        >
          <div
            className={cn(
              'px-5 py-3.5 border-b flex items-center justify-between shrink-0',
              isDark ? 'border-slate-800' : 'border-slate-100'
            )}
          >
            <h2
              className={cn(
                'text-sm font-bold flex items-center gap-2',
                isDark ? 'text-slate-100' : 'text-slate-800'
              )}
            >
              <Users className="h-4 w-4 text-teal-600" />
              Daftar Antrean Menunggu
            </h2>
            <span className="text-xs font-semibold text-slate-400 tabular-nums">
              {upcomingQueue.length} pasien
            </span>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start">
            {upcomingQueue.length === 0 ? (
              <p className="text-sm text-slate-400 col-span-full py-8 text-center">
                Tidak ada antrean menunggu.
              </p>
            ) : (
              upcomingQueue.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    'rounded-2xl p-3.5 flex items-center justify-between gap-2',
                    isDark ? 'bg-slate-950/70' : 'bg-slate-50'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        'font-mono text-2xl font-extrabold tabular-nums',
                        isDark ? 'text-cyan-300' : 'text-teal-700'
                      )}
                    >
                      {item.displayCode}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={cn(
                          'text-sm font-semibold truncate',
                          isDark ? 'text-white' : 'text-slate-900'
                        )}
                      >
                        {item.maskedName}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {item.poliName}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium shrink-0 text-slate-500">
                    <span
                      className={cn(
                        'h-2 w-2 rounded-full',
                        item.hasTriage ? 'bg-emerald-500' : 'bg-amber-400'
                      )}
                    />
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
  isDark,
}: {
  pharmacy: QueueDisplaySnapshot['pharmacy'];
  isDark: boolean;
}) {
  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Obat Siap Diambil */}
      <section
        className={cn(
          'lg:col-span-7 rounded-3xl border p-6 flex flex-col min-h-0',
          isDark
            ? 'border-emerald-500/30 bg-slate-900'
            : 'border-emerald-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
        )}
      >
        <div className="flex items-center justify-between mb-5 shrink-0">
          <h2
            className={cn(
              'text-xl sm:text-2xl font-bold flex items-center gap-2.5',
              isDark ? 'text-emerald-300' : 'text-emerald-800'
            )}
          >
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            Obat Siap Diambil
          </h2>
          <span
            className={cn(
              'rounded-full px-3.5 py-1 text-xs font-bold tabular-nums',
              isDark
                ? 'bg-emerald-500/20 text-emerald-200'
                : 'bg-emerald-50 text-emerald-700'
            )}
          >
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
                className={cn(
                  'rounded-2xl p-4 flex items-center justify-between gap-3',
                  isDark ? 'bg-emerald-500/15' : 'bg-emerald-50/80'
                )}
              >
                <div className="min-w-0">
                  <p
                    className={cn(
                      'text-xl font-bold truncate',
                      isDark ? 'text-white' : 'text-slate-900'
                    )}
                  >
                    {rx.maskedName}
                  </p>
                  <p
                    className={cn(
                      'text-xs font-medium mt-0.5',
                      isDark ? 'text-emerald-300' : 'text-emerald-700'
                    )}
                  >
                    {rx.poliName} · Loket Obat
                  </p>
                </div>
                <span
                  className={cn(
                    'font-mono text-3xl font-extrabold tabular-nums shrink-0',
                    isDark ? 'text-emerald-300' : 'text-emerald-700'
                  )}
                >
                  {rx.displayCode}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Sedang Disiapkan */}
      <section
        className={cn(
          'lg:col-span-5 rounded-3xl border p-6 flex flex-col min-h-0',
          isDark
            ? 'border-slate-800 bg-slate-900'
            : 'border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
        )}
      >
        <div className="flex items-center justify-between mb-4 shrink-0">
          <h2
            className={cn(
              'text-lg font-bold flex items-center gap-2',
              isDark ? 'text-slate-100' : 'text-slate-800'
            )}
          >
            <Pill className="h-5 w-5 text-amber-500" />
            Sedang Disiapkan
          </h2>
          <span className="text-xs font-semibold text-slate-400 tabular-nums">
            {pharmacy.waitingCount} antrean baru
          </span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5">
          {pharmacy.processing.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              Tidak ada resep sedang diracik saat ini.
            </div>
          ) : (
            pharmacy.processing.map((rx) => (
              <div
                key={rx.id}
                className={cn(
                  'rounded-2xl p-4 flex items-center justify-between gap-3',
                  isDark ? 'bg-slate-950/70' : 'bg-slate-50'
                )}
              >
                <div className="min-w-0">
                  <p
                    className={cn(
                      'text-lg font-semibold truncate',
                      isDark ? 'text-white' : 'text-slate-900'
                    )}
                  >
                    {rx.maskedName}
                  </p>
                  <p className="text-xs text-slate-400">{rx.poliName}</p>
                </div>
                <span
                  className={cn(
                    'font-mono text-2xl font-extrabold tabular-nums shrink-0',
                    isDark ? 'text-amber-300' : 'text-slate-700'
                  )}
                >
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
