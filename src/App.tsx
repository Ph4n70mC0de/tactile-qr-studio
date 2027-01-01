import { useRef, useState, useMemo, useCallback, useEffect } from 'react';
import { useQREditor } from './hooks/useQREditor';
import { QRPreview, buildOptions } from './components/QRPreview';
import { QRContentForm } from './components/QRContentForm';
import { QRAppearanceForm } from './components/QRAppearanceForm';
import { GitHubStarBadge } from './components/GitHubStarBadge';
import { Card } from './components/ui/Card';
import { Button } from './components/ui/Button';
import { PRESETS } from './lib/presets';
import { ContentType } from './types';
import { Download, RotateCcw, AlertTriangle, Settings, Image as ImageIcon, Type, Link, Mail, Phone, Wifi } from 'lucide-react';
import QRCodeStyling from 'qr-code-styling';
import { validatePayload, validateAppearance, validateExport } from './domain/qrValidation';
import { generateSafeFilenameStem } from './domain/qrExport';

const TYPE_ICONS: Record<ContentType, React.ReactNode> = {
  text: <Type className="w-4 h-4" />,
  url: <Link className="w-4 h-4" />,
  email: <Mail className="w-4 h-4" />,
  phone: <Phone className="w-4 h-4" />,
  wifi: <Wifi className="w-4 h-4" />,
};

export default function App() {
  const {
    payload,
    payloadString,
    appearance,
    updatePayload,
    changeType,
    updateAppearance,
    applyPreset,
    reset
  } = useQREditor();

  const qrRef = useRef<QRCodeStyling | null>(null);
  const exportTimerRef = useRef<number | null>(null);
  const [activeTab, setActiveTab] = useState<'content' | 'appearance' | 'presets'>('content');
  const [exportStatus, setExportStatus] = useState<'idle' | 'exporting' | 'success' | 'error'>('idle');
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (exportTimerRef.current !== null) {
        window.clearTimeout(exportTimerRef.current);
        exportTimerRef.current = null;
      }
    };
  }, []);

  const payloadValid = useMemo(() => {
    const result = validatePayload(payload);
    return result.isValid;
  }, [payload]);

  const payloadMessages = useMemo(() => {
    return validatePayload(payload).messages;
  }, [payload]);

  const appearanceMessages = useMemo(() => {
    return validateAppearance(appearance, payload);
  }, [appearance, payload]);

  const hasCapacityError = useMemo(
    () => appearanceMessages.some((m) => m.code === 'payload_exceeds_capacity'),
    [appearanceMessages]
  );

  const isSignalLocked = Boolean(payloadString && payloadValid && !hasCapacityError);

  const handleDownload = useCallback(async (extension: 'png' | 'svg') => {
    if (!qrRef.current) return;

    const exportMessages = validateExport(appearance, payload, extension);
    const hasErrors = exportMessages.some(m => m.severity === 'error');

    if (hasErrors) {
      setExportStatus('error');
      setExportError(exportMessages.filter(m => m.severity === 'error').map(m => m.message).join(' '));
      return;
    }

    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = null;
    }

    setExportStatus('exporting');
    setExportError(null);

    const tempLogoUrl = appearance.logoFile ? URL.createObjectURL(appearance.logoFile) : undefined;
    try {
      // Flush latest immediate options before export so rapid changes are never stale
      qrRef.current.update(buildOptions(payloadString, appearance, tempLogoUrl));
      const filenameStem = generateSafeFilenameStem(payloadString || 'qr-code');
      await qrRef.current.download({ name: filenameStem, extension });

      exportTimerRef.current = window.setTimeout(() => {
        exportTimerRef.current = null;
        setExportStatus('success');
      }, 250);
    } catch (err) {
      setExportStatus('error');
      setExportError(err instanceof Error ? err.message : 'Export failed. Please try again.');
    } finally {
      if (tempLogoUrl) {
        URL.revokeObjectURL(tempLogoUrl);
      }
    }
  }, [qrRef, appearance, payload, payloadString]);

  const handleExport = (format: 'png' | 'svg') => {
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = null;
    }
    setExportStatus('idle');
    setExportError(null);
    void handleDownload(format);
  };

  const clearExportFeedback = useCallback(() => {
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = null;
    }
    setExportStatus((prev) => (prev === 'idle' ? prev : 'idle'));
    setExportError((prev) => (prev === null ? prev : null));
  }, []);

  const handleUpdatePayload = useCallback(
    (next: Parameters<typeof updatePayload>[0]) => {
      clearExportFeedback();
      updatePayload(next);
    },
    [clearExportFeedback, updatePayload]
  );

  const handleChangeType = useCallback(
    (type: ContentType) => {
      clearExportFeedback();
      changeType(type);
    },
    [clearExportFeedback, changeType]
  );

  const handleUpdateAppearance = useCallback(
    (updates: Parameters<typeof updateAppearance>[0]) => {
      clearExportFeedback();
      updateAppearance(updates);
    },
    [clearExportFeedback, updateAppearance]
  );

  const handleApplyPreset = useCallback(
    (preset: Parameters<typeof applyPreset>[0]) => {
      clearExportFeedback();
      applyPreset(preset);
    },
    [clearExportFeedback, applyPreset]
  );

  const handleReset = useCallback(() => {
    clearExportFeedback();
    reset();
  }, [clearExportFeedback, reset]);

  const tabs = useMemo(() => [
    { id: 'content' as const, label: 'Content', icon: <Type className="w-4 h-4" /> },
    { id: 'appearance' as const, label: 'Appearance', icon: <Settings className="w-4 h-4" /> },
    { id: 'presets' as const, label: 'Presets', icon: <Wifi className="w-4 h-4" /> },
  ], []);

  const tabListRef = useRef<HTMLDivElement>(null);

  const handleTabKeyDown = useCallback((e: React.KeyboardEvent<HTMLButtonElement>) => {
    const container = tabListRef.current;
    if (!container) return;

    const tabButtons = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const currentIndex = tabButtons.findIndex(tab => tab === e.currentTarget);

    let newIndex = currentIndex;

    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        newIndex = (currentIndex + 1) % tabButtons.length;
        e.preventDefault();
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        newIndex = (currentIndex - 1 + tabButtons.length) % tabButtons.length;
        e.preventDefault();
        break;
      case 'Home':
        newIndex = 0;
        e.preventDefault();
        break;
      case 'End':
        newIndex = tabButtons.length - 1;
        e.preventDefault();
        break;
      default:
        return;
    }

    const newTab = tabs[newIndex];
    setActiveTab(newTab.id);
    tabButtons[newIndex].focus();
  }, [tabs]);

  const isExportDisabled =
    !payloadString || !payloadValid || hasCapacityError || exportStatus === 'exporting';

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-clip bg-neu-base cyber-grid-bg safe-area-shell sm:py-12 sm:px-6 lg:px-8 font-sans text-neu-text">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:bg-[#1a1c30] focus:text-violet-100 focus:border focus:border-violet-400 focus:shadow-[0_0_24px_rgba(168,85,247,0.5)] focus:outline-none"
      >
        Skip to main content
      </a>

      {/* Ambient background plasma glow orbs & diagonal aurora sweep (pure radial gradients — zero Gaussian blur cost) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden cyber-contain-strict">
        <div
          className="absolute -top-44 -left-1/4 w-[150%] h-[560px]"
          style={{
            background:
              'radial-gradient(ellipse 52% 48% at 50% 50%, rgba(124,58,237,0.16) 0%, rgba(192,132,252,0.09) 34%, transparent 72%)',
            animation: 'cyber-ambient-sweep 18s ease-in-out infinite',
            willChange: 'transform, opacity',
          }}
        />
        <div
          className="absolute -top-72 -left-64 w-[820px] h-[820px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(124,58,237,0.34) 0%, rgba(88,28,135,0.18) 32%, rgba(76,29,149,0.06) 56%, transparent 72%)',
            animation: 'cyber-orb-drift 16s ease-in-out infinite',
            willChange: 'transform, opacity',
          }}
        />
        <div
          className="absolute -bottom-80 -right-60 w-[860px] h-[860px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(147,51,234,0.28) 0%, rgba(88,28,135,0.14) 34%, rgba(76,29,149,0.05) 56%, transparent 72%)',
            animation: 'cyber-orb-drift 20s ease-in-out infinite reverse',
            willChange: 'transform, opacity',
          }}
        />
        <div
          className="absolute top-[10%] right-[2%] w-[640px] h-[640px] rounded-full opacity-75"
          style={{
            background:
              'radial-gradient(circle, rgba(168,85,247,0.15) 0%, rgba(124,58,237,0.06) 38%, transparent 70%)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight bg-gradient-to-r from-[#d8b4fe] via-[#a78bfa] to-[#9333ea] bg-clip-text text-transparent drop-shadow-[0_0_24px_rgba(167,139,250,0.45)]">
              Tactile QR Studio
            </h1>
            <p className="text-neu-text-muted mt-1.5 text-sm sm:text-base">
              Design and generate custom QR codes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <GitHubStarBadge />

            <div
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-xs font-mono uppercase tracking-[0.14em] border md:backdrop-blur-md transition-[border-color,box-shadow,background-color,color] duration-300 ${
                isSignalLocked
                  ? 'bg-emerald-950/75 border-emerald-400/45 text-emerald-200 shadow-[0_0_18px_rgba(16,185,129,0.18)]'
                  : 'bg-[#16182a]/95 border-violet-400/35 text-violet-200 shadow-[0_0_16px_rgba(147,51,234,0.18)]'
              }`}
            >
              <span aria-hidden="true" className="relative flex h-2 w-2">
                <span
                  className={`absolute inline-flex h-full w-full rounded-full cyber-status-ping ${
                    isSignalLocked ? 'bg-emerald-400' : 'bg-violet-400'
                  }`}
                />
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    isSignalLocked ? 'bg-emerald-300' : 'bg-violet-300'
                  }`}
                />
              </span>
              {isSignalLocked ? 'Signal Locked' : 'Awaiting Payload'}
            </div>

            <Button
              type="button"
              size="sm"
              onClick={handleReset}
              className="group gap-2 rounded-full"
            >
              <RotateCcw className="w-3.5 h-3.5 transition-transform duration-300 group-hover:-rotate-180" />
              Reset
            </Button>
          </div>
        </header>

        <main id="main-content" className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-7 xl:col-span-8 space-y-6 sm:space-y-7">
            <Card
              className="flex flex-wrap gap-2.5 sm:gap-4 justify-center sm:justify-start p-3 sm:p-4"
              role="tablist"
              ref={tabListRef}
            >
              {tabs.map(tab => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls={`panel-${tab.id}`}
                    tabIndex={isActive ? 0 : -1}
                    onKeyDown={handleTabKeyDown}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative min-h-[44px] px-2.5 sm:px-6 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold capitalize transition-[transform,border-color,box-shadow,background-color,color] duration-200 outline-none focus-visible:ring-2 focus-visible:ring-violet-400 flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap flex-1 sm:flex-none cursor-pointer
                      ${isActive ? 'cyber-tab-active' : 'cyber-button'}`}
                  >
                    <span className="shrink-0" aria-hidden="true">{tab.icon}</span>
                    {tab.label}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-[1px] left-1/2 -translate-x-1/2 w-[56%] h-[2px] rounded-full bg-gradient-to-r from-transparent via-fuchsia-300 to-transparent shadow-[0_0_10px_rgba(216,180,254,0.9)]"
                      />
                    )}
                  </button>
                );
              })}
            </Card>

            <Card
              glow
              className="min-h-0 lg:min-h-[460px] p-4 sm:p-8"
              id={`panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`tab-${activeTab}`}
              tabIndex={0}
            >
              {activeTab === 'content' && (
                <div className="space-y-8 cyber-panel-in">
                  <div>
                    <h2 className="text-lg font-semibold text-[#eef0ff] mb-4">Content Type</h2>
                    <div className="flex flex-wrap gap-2.5 sm:gap-3" role="radiogroup" aria-label="Content type">
                      {(Object.keys(TYPE_ICONS) as ContentType[]).map(type => (
                        <button
                          key={type}
                          type="button"
                          role="radio"
                          aria-checked={payload.type === type}
                          onClick={() => handleChangeType(type)}
                          className={`flex items-center gap-2 min-h-[44px] px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-medium capitalize transition-[transform,border-color,box-shadow,background-color,color] duration-200 outline-none focus-visible:ring-2 focus-visible:ring-violet-400 cursor-pointer
                            ${payload.type === type
                              ? 'cyber-pill-active font-semibold'
                              : 'cyber-button'}`}
                        >
                          {TYPE_ICONS[type]}
                          <span>{type}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="h-px bg-gradient-to-r from-violet-300/18 via-violet-300/10 to-transparent w-full" />

                  <div>
                    <h2 className="text-lg font-semibold text-[#eef0ff] mb-4">Payload</h2>
                    <QRContentForm payload={payload} onChange={handleUpdatePayload} />

                    {payloadMessages.filter(m => m.severity === 'error').length > 0 && (
                      <div className="mt-4 space-y-2.5" role="alert" aria-live="polite">
                        {payloadMessages.filter(m => m.severity === 'error').map(msg => (
                          <p
                            key={msg.code}
                            className="text-sm font-medium cyber-error-banner px-4 py-2.5 rounded-xl"
                          >
                            {msg.message}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'appearance' && (
                <div className="space-y-6 cyber-panel-in">
                  <h2 className="text-lg font-semibold text-[#eef0ff]">Appearance Settings</h2>
                  <QRAppearanceForm appearance={appearance} onChange={handleUpdateAppearance} />
                </div>
              )}

              {activeTab === 'presets' && (
                <div className="space-y-6 cyber-panel-in">
                  <h2 className="text-lg font-semibold text-[#eef0ff]">Design Presets</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-5">
                    {PRESETS.map(preset => {
                      const fg = preset.appearance.foregroundColor ?? '#000000';
                      const bg = preset.appearance.backgroundColor ?? '#ffffff';
                      const isTransparent = Boolean(preset.appearance.transparentBackground);
                      const isPresetActive =
                        appearance.foregroundColor.toLowerCase() === fg.toLowerCase() &&
                        appearance.backgroundColor.toLowerCase() === bg.toLowerCase() &&
                        appearance.transparentBackground === isTransparent &&
                        appearance.moduleStyle === (preset.appearance.moduleStyle ?? appearance.moduleStyle) &&
                        appearance.finderStyle === (preset.appearance.finderStyle ?? appearance.finderStyle) &&
                        appearance.errorCorrectionLevel === (preset.appearance.errorCorrectionLevel ?? appearance.errorCorrectionLevel);
                      const dotRadius =
                        preset.appearance.moduleStyle === 'dots'
                          ? 'rounded-full'
                          : preset.appearance.moduleStyle === 'rounded'
                            ? 'rounded-[3px]'
                            : 'rounded-none';

                      return (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={isPresetActive}
                          onClick={() => handleApplyPreset(preset)}
                          className={`group relative p-3.5 sm:p-5 rounded-2xl flex flex-col items-center justify-center gap-3.5 transition-[transform,border-color,box-shadow,background-color,color] duration-200 outline-none focus-visible:ring-2 focus-visible:ring-violet-400 cursor-pointer ${
                            isPresetActive ? 'cyber-pill-active' : 'cyber-button'
                          }`}
                        >
                          {isPresetActive && (
                            <span className="absolute top-2.5 right-2.5 rounded-full bg-fuchsia-300/20 border border-fuchsia-300/60 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-fuchsia-100">
                              Active
                            </span>
                          )}
                          <div
                            aria-hidden="true"
                            className={`w-14 h-14 rounded-xl p-2 grid grid-cols-3 gap-1 border border-white/15 shadow-inner transition-transform duration-200 group-hover:scale-105 ${isTransparent ? 'cyber-checker-bg' : ''}`}
                            style={isTransparent ? undefined : { backgroundColor: bg }}
                          >
                            {[1, 1, 1, 1, 0, 1, 1, 1, 0].map((filled, idx) => (
                              <span
                                key={idx}
                                className={dotRadius}
                                style={{
                                  backgroundColor: filled ? fg : 'transparent',
                                }}
                              />
                            ))}
                          </div>
                          <span className={`font-medium text-sm transition-colors ${
                            isPresetActive ? 'text-white' : 'text-[#e6e9f7] group-hover:text-violet-200'
                          }`}>
                            {preset.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </Card>
          </div>

          <div className="lg:col-span-5 xl:col-span-4 space-y-6 lg:sticky lg:top-8">
            <QRPreview
              data={payloadString}
              appearance={appearance}
              onInstanceReady={(instance) => { qrRef.current = instance; }}
            />

            <div className="space-y-3" aria-live="polite">
              {appearanceMessages.map(msg => {
                if (msg.severity === 'info') return null;
                const isError = msg.severity === 'error';
                return (
                  <Card
                    key={msg.code}
                    className={`p-4 flex gap-3 items-start ${
                      isError ? 'cyber-error-banner' : 'cyber-warning-banner'
                    }`}
                  >
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                    <p className="text-sm font-medium">{msg.message}</p>
                  </Card>
                );
              })}
            </div>

            {exportStatus === 'error' && exportError && (
              <Card className="p-4 flex gap-3 items-start cyber-error-banner" role="alert">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <p className="text-sm font-medium">{exportError}</p>
              </Card>
            )}

            <Card className="p-6 space-y-4">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-[1px] left-1/2 -translate-x-1/2 w-[48%] h-[1px] bg-gradient-to-r from-transparent via-violet-300/80 to-transparent"
              />
              <h3 className="font-semibold text-center text-[#eef0ff] tracking-wide">Export Code</h3>
              <div className="grid grid-cols-2 gap-4">
                <Button
                  onClick={() => handleExport('png')}
                  className="w-full gap-2"
                  disabled={isExportDisabled}
                >
                  <ImageIcon className="w-4 h-4" />
                  PNG
                </Button>
                <Button
                  onClick={() => handleExport('svg')}
                  className="w-full gap-2"
                  disabled={isExportDisabled}
                >
                  <Download className="w-4 h-4" />
                  SVG
                </Button>
              </div>

              {exportStatus === 'exporting' && (
                <div className="space-y-2" aria-live="polite">
                  <div
                    aria-hidden="true"
                    className="h-1.5 w-full overflow-hidden rounded-full bg-[#101220] border border-violet-400/20"
                  >
                    <div className="h-full w-full cyber-flow-bar shadow-[0_0_12px_rgba(192,132,252,0.8)]" />
                  </div>
                  <p className="text-sm text-violet-300 text-center">
                    Exporting your QR code...
                  </p>
                </div>
              )}

              {exportStatus === 'success' && (
                <p
                  className="text-sm text-emerald-200 text-center bg-emerald-950/45 border border-emerald-400/40 rounded-xl px-3 py-2 shadow-[0_0_16px_rgba(16,185,129,0.18)]"
                  aria-live="polite"
                >
                  QR code exported successfully!
                </p>
              )}
            </Card>
          </div>
        </main>

        <footer className="pt-4">
          <div
            aria-hidden="true"
            className="h-px w-full bg-gradient-to-r from-transparent via-violet-400/30 to-transparent"
          />
          <div className="pt-6 pb-2 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-neu-text-muted">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="relative flex h-2 w-2 shrink-0">
                <span className="absolute inline-flex h-full w-full rounded-full bg-violet-400 cyber-status-ping" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-violet-300" />
              </span>
              <p>
                Built by{' '}
                <a
                  href="https://github.com/Ph4n70mC0de"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-violet-200 hover:text-fuchsia-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded-md"
                >
                  Jonny Candes
                </a>{' '}
                <span className="font-mono text-xs text-violet-300/75">(@Ph4n70mC0de)</span>
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden md:inline-flex items-center font-mono text-[11px] uppercase tracking-[0.14em] text-violet-200/70">
                100% Client-Side
              </span>
              <span aria-hidden="true" className="hidden md:inline text-violet-400/45">
                •
              </span>
              <a
                href="https://github.com/Ph4n70mC0de/tactile-qr-studio"
                target="_blank"
                rel="noopener noreferrer"
                className="cyber-button rounded-full px-3.5 py-1.5 text-xs font-medium inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
              >
                <svg
                  aria-hidden="true"
                  className="w-3.5 h-3.5"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                  />
                </svg>
                GitHub
              </a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
