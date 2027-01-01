import { useEffect, useRef, useMemo, useCallback, useDeferredValue, useState } from 'react';
import QRCodeStyling, {
  DrawType,
  TypeNumber,
  Mode,
  ErrorCorrectionLevel,
  DotType,
  CornerSquareType,
  CornerDotType,
  Options
} from 'qr-code-styling';
import { QRAppearance } from '../types';
import { Card } from './ui/Card';
import { encodeUtf8BinaryString } from '../domain/qrPayload';

interface QRPreviewProps {
  data: string;
  appearance: QRAppearance;
  onInstanceReady?: (instance: QRCodeStyling) => void;
}

const HUD_PARTICLES = [
  { top: '14%', left: '20%', size: 3, delay: '0s', duration: '3.6s' },
  { top: '22%', left: '78%', size: 2.5, delay: '0.8s', duration: '3.1s' },
  { top: '32%', left: '66%', size: 3.5, delay: '1.5s', duration: '4.1s' },
  { top: '42%', left: '12%', size: 2, delay: '0.4s', duration: '3.5s' },
  { top: '62%', left: '84%', size: 2.5, delay: '1.9s', duration: '2.9s' },
  { top: '76%', left: '24%', size: 3, delay: '1.1s', duration: '3.7s' },
  { top: '18%', left: '54%', size: 2, delay: '2.2s', duration: '4.2s' },
  { top: '68%', left: '62%', size: 2, delay: '0.6s', duration: '3.2s' },
  { top: '28%', left: '34%', size: 2, delay: '1.4s', duration: '3.8s' },
  { top: '54%', left: '18%', size: 2.5, delay: '2.5s', duration: '3.4s' },
  { top: '82%', left: '70%', size: 2.5, delay: '0.9s', duration: '4.0s' },
  { top: '46%', left: '88%', size: 2, delay: '1.7s', duration: '3.3s' },
];

const COMPASS_TICKS = Array.from({ length: 36 }, (_, i) => i * 10);

export function buildOptions(data: string, appearance: QRAppearance, logoImage?: string): Options {
  const encodedData = encodeUtf8BinaryString(data || ' ');
  return {
    width: appearance.size,
    height: appearance.size,
    type: "svg" as DrawType,
    data: encodedData,
    image: logoImage,
    margin: appearance.margin,
    qrOptions: {
      typeNumber: 0 as TypeNumber,
      mode: "Byte" as Mode,
      errorCorrectionLevel: appearance.errorCorrectionLevel as ErrorCorrectionLevel
    },
    imageOptions: {
      hideBackgroundDots: true,
      imageSize: appearance.logoSize,
      margin: 5,
      crossOrigin: "anonymous"
    },
    dotsOptions: {
      color: appearance.foregroundColor,
      type: (appearance.moduleStyle === 'dots' ? 'dots' : appearance.moduleStyle === 'rounded' ? 'rounded' : 'square') as DotType
    },
    backgroundOptions: {
      color: appearance.transparentBackground ? 'transparent' : appearance.backgroundColor,
    },
    cornersSquareOptions: {
      color: appearance.foregroundColor,
      type: (appearance.finderStyle === 'dot' ? 'dot' : appearance.finderStyle === 'extra-rounded' ? 'extra-rounded' : 'square') as CornerSquareType
    },
    cornersDotOptions: {
      color: appearance.foregroundColor,
      type: (appearance.finderStyle === 'dot' ? 'dot' : appearance.finderStyle === 'extra-rounded' ? 'dot' : 'square') as CornerDotType
    }
  };
}

export function QRPreview({ data, appearance, onInstanceReady }: QRPreviewProps) {
  const ref = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const tiltRafRef = useRef<number | null>(null);
  const pendingTiltRef = useRef<{ rx: number; ry: number } | null>(null);
  const qrCode = useRef<QRCodeStyling | null>(null);
  const prevLogoImageRef = useRef<string | undefined>(undefined);
  const lastRenderErrorRef = useRef<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);

  const logoImage = useMemo(() => {
    if (!appearance.logoFile) return undefined;
    return URL.createObjectURL(appearance.logoFile);
  }, [appearance.logoFile]);

  const deferredData = useDeferredValue(data);
  const deferredAppearance = useDeferredValue(appearance);

  const options = useMemo(
    () => buildOptions(deferredData, deferredAppearance, logoImage),
    [deferredData, deferredAppearance, logoImage]
  );
  const isValid = useMemo(() => Boolean(data && data.trim().length > 0), [data]);
  const lockKey = `${isValid}-${appearance.moduleStyle}-${appearance.finderStyle}-${appearance.foregroundColor}`;

  useEffect(() => {
    return () => {
      if (tiltRafRef.current !== null) {
        cancelAnimationFrame(tiltRafRef.current);
        tiltRafRef.current = null;
      }
    };
  }, []);

  const handleStagePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    const maxTilt = 4;
    pendingTiltRef.current = {
      rx: -ny * maxTilt * 2,
      ry: nx * maxTilt * 2,
    };
    if (tiltRafRef.current === null) {
      tiltRafRef.current = requestAnimationFrame(() => {
        tiltRafRef.current = null;
        const stage = tiltRef.current;
        const tilt = pendingTiltRef.current;
        if (stage && tilt) {
          stage.style.setProperty('--tilt-x', `${tilt.rx.toFixed(2)}deg`);
          stage.style.setProperty('--tilt-y', `${tilt.ry.toFixed(2)}deg`);
        }
      });
    }
  }, []);

  const handleStagePointerLeave = useCallback(() => {
    if (tiltRafRef.current !== null) {
      cancelAnimationFrame(tiltRafRef.current);
      tiltRafRef.current = null;
    }
    pendingTiltRef.current = null;
    const stage = tiltRef.current;
    if (!stage) return;
    stage.style.setProperty('--tilt-x', '0deg');
    stage.style.setProperty('--tilt-y', '0deg');
  }, []);

  useEffect(() => {
    const prev = prevLogoImageRef.current;
    if (prev && prev !== logoImage) {
      URL.revokeObjectURL(prev);
    }
    prevLogoImageRef.current = logoImage;

    return () => {
      if (prevLogoImageRef.current) {
        URL.revokeObjectURL(prevLogoImageRef.current);
      }
    };
  }, [logoImage]);

  const stableOnInstanceReady = useRef(onInstanceReady);
  useEffect(() => {
    stableOnInstanceReady.current = onInstanceReady;
  });

  useEffect(() => {
    const container = ref.current;
    if (!container) return;

    let nextError: string | null = null;
    try {
      if (!qrCode.current) {
        qrCode.current = new QRCodeStyling(options);
        qrCode.current.append(container);
        stableOnInstanceReady.current?.(qrCode.current);
      } else {
        qrCode.current.update(options);
      }
    } catch (err) {
      nextError =
        err instanceof Error
          ? err.message
          : 'Unable to encode this QR payload. Try shortening the content or lowering error correction.';
    }

    if (nextError !== lastRenderErrorRef.current) {
      lastRenderErrorRef.current = nextError;
      const errorToSet = nextError;
      queueMicrotask(() => {
        setRenderError(errorToSet);
      });
    }
  }, [options]);

  useEffect(() => {
    const container = ref.current;
    return () => {
      if (container) {
        container.innerHTML = '';
      }
      qrCode.current = null;
    };
  }, []);

  return (
    <Card
      glow
      onPointerMove={handleStagePointerMove}
      onPointerLeave={handleStagePointerLeave}
      className="group flex flex-col items-center justify-center relative min-h-[340px] sm:min-h-[440px] px-4 py-11 sm:px-8 sm:py-14"
    >
      {/* Decorative HUD backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl cyber-contain-paint"
      >
        {/* Ambient radial purple plasma glow (pure radial gradient — zero blur filter cost) */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[460px] h-[460px] rounded-full transition-opacity duration-500"
          style={{
            opacity: isValid ? 0.92 : 0.78,
            background: isValid
              ? 'radial-gradient(circle, rgba(168,85,247,0.38) 0%, rgba(124,58,237,0.18) 32%, rgba(88,28,135,0.06) 54%, transparent 72%)'
              : 'radial-gradient(circle, rgba(147,51,234,0.34) 0%, rgba(88,28,135,0.16) 34%, rgba(76,29,149,0.05) 56%, transparent 72%)',
          }}
        />

        {/* 3 counter-rotating concentric orbital HUD radar rings */}
        <svg
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(390px,88vw)] h-[min(390px,88vw)] text-violet-400/25"
          viewBox="0 0 360 360"
          fill="none"
        >
          {/* Outer precision tick-marked compass ring */}
          <g
            style={{
              transformOrigin: 'center',
              transformBox: 'fill-box',
              animation: 'cyber-orbit-cw 46s linear infinite',
              willChange: 'transform',
            }}
          >
            <circle cx="180" cy="180" r="166" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.45" />
            {COMPASS_TICKS.map((deg) => (
              <line
                key={deg}
                x1="180"
                y1={deg % 30 === 0 ? '10' : '13'}
                x2="180"
                y2="18"
                stroke="#c084fc"
                strokeWidth={deg % 90 === 0 ? '1.6' : deg % 30 === 0 ? '1.1' : '0.7'}
                strokeOpacity={deg % 30 === 0 ? '0.62' : '0.32'}
                transform={`rotate(${deg} 180 180)`}
              />
            ))}
          </g>

          {/* Middle segmented lavender arc ring */}
          <g
            style={{
              transformOrigin: 'center',
              transformBox: 'fill-box',
              animation: 'cyber-orbit-ccw 30s linear infinite',
              willChange: 'transform',
            }}
          >
            <circle cx="180" cy="180" r="146" stroke="#c084fc" strokeWidth="1.25" strokeOpacity="0.38" strokeDasharray="64 26 14 22" />
            <circle cx="180" cy="180" r="140" stroke="currentColor" strokeWidth="0.6" strokeOpacity="0.45" />
          </g>

          {/* Inner glowing dashed energy ring */}
          <g
            style={{
              transformOrigin: 'center',
              transformBox: 'fill-box',
              animation: 'cyber-orbit-cw 22s linear infinite',
              willChange: 'transform',
            }}
          >
            <circle cx="180" cy="180" r="128" stroke="#e879f9" strokeWidth="1.15" strokeOpacity="0.32" strokeDasharray="18 14" />
          </g>
        </svg>

        {/* Outer corner HUD brackets */}
        <span className="absolute top-3.5 left-3.5 w-7 h-7 border-t-2 border-l-2 border-violet-400/50 rounded-tl-xl" />
        <span className="absolute top-3.5 right-3.5 w-7 h-7 border-t-2 border-r-2 border-violet-400/50 rounded-tr-xl" />
        <span className="absolute bottom-3.5 left-3.5 w-7 h-7 border-b-2 border-l-2 border-violet-400/50 rounded-bl-xl" />
        <span className="absolute bottom-3.5 right-3.5 w-7 h-7 border-b-2 border-r-2 border-violet-400/50 rounded-br-xl" />

        {/* Top monospace telemetry strip */}
        <div className="absolute top-4 inset-x-10 sm:inset-x-12 flex items-center justify-between text-[10px] font-mono tracking-[0.14em] sm:tracking-[0.18em] text-violet-200/70">
          <span className="inline-flex items-center gap-1.5">
            <span className="relative flex h-1.5 w-1.5">
              <span
                className={`absolute inline-flex h-full w-full rounded-full cyber-status-ping ${
                  isValid ? 'bg-emerald-400' : 'bg-violet-400'
                }`}
              />
              <span
                className={`relative inline-flex rounded-full h-1.5 w-1.5 ${
                  isValid ? 'bg-emerald-300' : 'bg-violet-300'
                }`}
              />
            </span>
            OPTICAL MATRIX
          </span>
          <span className={isValid ? 'text-emerald-300/90' : 'text-violet-300/75'}>
            {isValid ? 'LOCKED' : 'STANDBY'}
          </span>
        </div>

        {/* Bottom monospace telemetry strip */}
        <div className="absolute bottom-4 inset-x-8 flex items-center justify-center gap-2 text-[10px] font-mono tracking-[0.14em] text-violet-200/65">
          <span>{appearance.size}PX</span>
          <span className="text-violet-400/50">•</span>
          <span>ECC {appearance.errorCorrectionLevel}</span>
          <span className="text-violet-400/50">•</span>
          <span>{appearance.moduleStyle.toUpperCase()}</span>
        </div>
      </div>

      {/* Inner Elevated Scanner Viewport with 3D tactile tilt */}
      <div
        ref={tiltRef}
        className="cyber-tilt-stage relative z-10 w-full max-w-[260px] sm:max-w-[296px] aspect-square rounded-2xl overflow-hidden bg-[#191b2f]/92 md:backdrop-blur-md border border-violet-400/32 shadow-[0_0_44px_rgba(139,92,246,0.32),0_20px_38px_rgba(4,5,14,0.72),inset_0_1px_0_rgba(233,213,255,0.18)] flex items-center justify-center"
      >
        {/* Signal lock ripple ring on valid QR generation / update */}
        {isValid && (
          <div
            key={lockKey}
            aria-hidden="true"
            className="pointer-events-none absolute inset-2 z-30 rounded-xl border-2 border-fuchsia-300/80 shadow-[0_0_24px_rgba(192,132,252,0.8)] cyber-lock-ripple"
          />
        )}

        {/* Inner glowing neon viewfinder corner brackets with micro-contraction on lock */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-20 transition-transform duration-300 ${
            isValid ? 'scale-[0.985]' : 'scale-100'
          }`}
        >
          <span className="absolute top-3 left-3 w-7 h-7 border-t-[2.5px] border-l-[2.5px] border-[#d8b4fe] rounded-tl-lg drop-shadow-[0_0_10px_rgba(216,180,254,0.9)]" />
          <span className="absolute top-3 right-3 w-7 h-7 border-t-[2.5px] border-r-[2.5px] border-[#d8b4fe] rounded-tr-lg drop-shadow-[0_0_10px_rgba(216,180,254,0.9)]" />
          <span className="absolute bottom-3 left-3 w-7 h-7 border-b-[2.5px] border-l-[2.5px] border-[#e879f9] rounded-bl-lg drop-shadow-[0_0_10px_rgba(232,121,249,0.85)]" />
          <span className="absolute bottom-3 right-3 w-7 h-7 border-b-[2.5px] border-r-[2.5px] border-[#e879f9] rounded-br-lg drop-shadow-[0_0_10px_rgba(232,121,249,0.85)]" />
        </div>

        {/* Blueprint reticle + 12 floating micro-particles when empty */}
        {!isValid && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <svg className="w-full h-full text-violet-300/22" viewBox="0 0 280 280" fill="none">
              <defs>
                <pattern id="qr-hud-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                  <path d="M 28 0 L 0 0 0 28" fill="none" stroke="currentColor" strokeWidth="0.6" opacity="0.5" />
                </pattern>
              </defs>
              <rect width="280" height="280" fill="url(#qr-hud-grid)" />
              <line x1="140" y1="22" x2="140" y2="258" stroke="currentColor" strokeWidth="0.75" opacity="0.68" />
              <line x1="22" y1="140" x2="258" y2="140" stroke="currentColor" strokeWidth="0.75" opacity="0.68" />
              <line x1="54" y1="54" x2="226" y2="226" stroke="currentColor" strokeWidth="0.6" opacity="0.45" />
              <line x1="226" y1="54" x2="54" y2="226" stroke="currentColor" strokeWidth="0.6" opacity="0.45" />
              <circle cx="140" cy="140" r="80" stroke="#c084fc" strokeWidth="0.9" opacity="0.38" />
              <circle
                cx="140"
                cy="140"
                r="52"
                stroke="#e879f9"
                strokeWidth="0.9"
                opacity="0.36"
                strokeDasharray="6 6"
                style={{
                  transformOrigin: 'center',
                  transformBox: 'fill-box',
                  animation: 'cyber-orbit-ccw 18s linear infinite',
                }}
              />
              <circle
                cx="140"
                cy="140"
                r="26"
                stroke="#d8b4fe"
                strokeWidth="1"
                opacity="0.45"
                style={{ animation: 'cyber-edge-shimmer 2.8s ease-in-out infinite' }}
              />
              <path d="M70 86 V70 H86 M194 70 H210 V86 M210 194 V210 H194 M86 210 H70 V194" stroke="#c084fc" strokeWidth="1.6" opacity="0.62" />
            </svg>

            {HUD_PARTICLES.map((p, idx) => (
              <span
                key={idx}
                className="absolute rounded-full bg-fuchsia-200 shadow-[0_0_8px_rgba(232,121,249,0.92)]"
                style={{
                  top: p.top,
                  left: p.left,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  animation: `cyber-float-particle ${p.duration} ease-in-out infinite`,
                  animationDelay: p.delay,
                  willChange: 'transform, opacity',
                }}
              />
            ))}
          </div>
        )}

        {/* Animated live QR container */}
        <div
          ref={ref}
          className={`relative z-10 w-full h-full p-5 items-center justify-center [&>svg]:w-full [&>svg]:h-full [&>svg]:max-w-full [&>svg]:max-h-full [&>svg]:block [&>svg]:rounded-lg [&>svg]:shadow-[0_0_24px_rgba(139,92,246,0.22)] ${isValid ? 'flex cyber-panel-in' : 'hidden'}`}
        />

        {/* Empty state message */}
        {!isValid && (
          <div className="absolute inset-0 z-10 flex items-center justify-center px-6 text-center">
            <span className="font-semibold text-base sm:text-lg tracking-wide text-[#e8eafc] drop-shadow-[0_0_16px_rgba(168,85,247,0.6)]">
              Enter content to preview
            </span>
          </div>
        )}

        {/* In-viewfinder encode error fallback */}
        {isValid && renderError && (
          <div
            role="alert"
            className="absolute inset-3 z-30 flex items-center justify-center rounded-xl bg-[#191b2f]/95 border border-rose-500/55 px-4 text-center text-xs font-medium text-rose-200"
          >
            {renderError}
          </div>
        )}

        {/* Screen-reader live region announcing QR readiness */}
        <span className="sr-only" role="status" aria-live="polite">
          {renderError
            ? `QR error: ${renderError}`
            : isValid
              ? 'QR code preview ready'
              : 'Enter content to preview QR code'}
        </span>

        {/* Dual-layer animated horizontal laser scanline beam (pure gradient wash — zero blur filter cost) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-20 transition-opacity duration-300 ${
            isValid ? 'opacity-35 group-hover:opacity-0' : 'opacity-100'
          }`}
        >
          <div className="cyber-scanline-beam absolute inset-x-0 top-0 h-full">
            <div className="relative w-full">
              <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-fuchsia-100 to-transparent shadow-[0_0_16px_2px_rgba(216,180,254,0.95),0_0_32px_5px_rgba(168,85,247,0.75)]" />
              <div
                className="h-16 w-full -mt-8"
                style={{
                  background:
                    'linear-gradient(180deg, transparent 0%, rgba(168,85,247,0.12) 28%, rgba(217,70,239,0.32) 50%, rgba(168,85,247,0.12) 72%, transparent 100%)',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
