import { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { QRAppearance } from '../types';
import { Label } from './ui/Label';
import { Slider } from './ui/Slider';
import { Image } from 'lucide-react';
import {
  MIN_QR_SIZE,
  MAX_QR_SIZE,
  MIN_LOGO_SIZE,
  MAX_LOGO_SIZE,
} from '../domain/qrAppearance';
import {
  LOGO_FILE_ACCEPT,
  MAX_LOGO_DIMENSION,
  MAX_LOGO_FILE_SIZE_BYTES,
  validateLogoFile,
} from '../domain/logoValidation';

interface QRAppearanceFormProps {
  appearance: QRAppearance;
  onChange: (updates: Partial<QRAppearance>) => void;
}

const MAX_MB = Math.round(MAX_LOGO_FILE_SIZE_BYTES / (1024 * 1024));

export function QRAppearanceForm({ appearance, onChange }: QRAppearanceFormProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isValidatingLogo, setIsValidatingLogo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const prevLogoPreviewRef = useRef<string | null>(null);
  const uploadRequestIdRef = useRef(0);

  const logoPreviewUrl = useMemo(() => {
    if (!appearance.logoFile) return null;
    return URL.createObjectURL(appearance.logoFile);
  }, [appearance.logoFile]);

  useEffect(() => {
    const prev = prevLogoPreviewRef.current;
    if (prev && prev !== logoPreviewUrl) {
      URL.revokeObjectURL(prev);
    }
    prevLogoPreviewRef.current = logoPreviewUrl;

    return () => {
      if (prevLogoPreviewRef.current) {
        URL.revokeObjectURL(prevLogoPreviewRef.current);
      }
    };
  }, [logoPreviewUrl]);

  const resetFileInput = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleLogoFile = useCallback(
    async (file: File | undefined | null) => {
      if (!file) return;
      const requestId = ++uploadRequestIdRef.current;
      setIsValidatingLogo(true);
      setLogoError(null);

      try {
        const result = await validateLogoFile(file);
        if (requestId !== uploadRequestIdRef.current) return;

        if (!result.valid) {
          setLogoError(result.message);
          return;
        }

        onChange({ logoFile: file });
      } finally {
        if (requestId === uploadRequestIdRef.current) {
          setIsValidatingLogo(false);
        }
        resetFileInput();
      }
    },
    [onChange, resetFileInput]
  );

  const handleRemoveLogo = useCallback(() => {
    uploadRequestIdRef.current += 1;
    setLogoError(null);
    setIsValidatingLogo(false);
    resetFileInput();
    onChange({ logoFile: null });
  }, [onChange, resetFileInput]);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="space-y-3">
          <Label htmlFor="fg-color">Foreground Color</Label>
          <div className="flex items-center gap-3">
            <div className="relative w-11 h-11 rounded-full bg-[#1a1c30] shadow-neu-sm border border-violet-300/25 hover:border-violet-400/65 hover:shadow-[0_0_16px_rgba(168,85,247,0.35)] transition-all overflow-hidden shrink-0">
              <input
                id="fg-color"
                type="color"
                value={appearance.foregroundColor}
                onChange={(e) => onChange({ foregroundColor: e.target.value })}
                aria-label="Foreground color"
                className="absolute inset-[-10px] w-16 h-16 cursor-pointer bg-transparent"
              />
            </div>
            <span className="text-xs text-[#c7cde8] uppercase font-mono bg-[#121423] border border-violet-300/15 px-2.5 py-1 rounded-lg">
              {appearance.foregroundColor}
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <Label htmlFor="bg-color">Background Color</Label>
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="relative w-11 h-11 rounded-full bg-[#1a1c30] shadow-neu-sm border border-violet-300/25 hover:border-violet-400/65 hover:shadow-[0_0_16px_rgba(168,85,247,0.35)] transition-all overflow-hidden shrink-0">
                <input
                  id="bg-color"
                  type="color"
                  value={appearance.backgroundColor}
                  onChange={(e) => onChange({ backgroundColor: e.target.value })}
                  disabled={appearance.transparentBackground}
                  aria-label="Background color"
                  className="absolute inset-[-10px] w-16 h-16 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-transparent"
                />
              </div>
              <span className="text-xs text-[#c7cde8] uppercase font-mono bg-[#121423] border border-violet-300/15 px-2.5 py-1 rounded-lg">
                {appearance.backgroundColor}
              </span>
            </div>
            <label className="flex items-center space-x-2.5 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                className="w-5 h-5 sm:w-4 sm:h-4 rounded bg-[#131524] border border-violet-400/40 accent-violet-500 focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:outline-none cursor-pointer"
                checked={appearance.transparentBackground}
                onChange={(e) => onChange({ transparentBackground: e.target.checked })}
              />
              <span className="text-sm text-[#d8dcf0]">Transparent</span>
            </label>
          </div>
        </div>
      </div>

      <div className="h-px bg-gradient-to-r from-transparent via-violet-300/18 to-transparent w-full" />

      <div className="space-y-6">
        <Slider
          id="qr-size"
          label="QR Size"
          min={MIN_QR_SIZE}
          max={MAX_QR_SIZE}
          step={16}
          value={appearance.size}
          formatValue={(v) => `${v}px`}
          onValueChange={(val) => onChange({ size: val })}
        />

        <Slider
          id="quiet-zone"
          label="Quiet Zone (Margin)"
          min={0}
          max={20}
          value={appearance.margin}
          formatValue={(v) => `${v} modules`}
          onValueChange={(val) => onChange({ margin: val })}
        />
      </div>

      <div className="h-px bg-gradient-to-r from-transparent via-violet-300/18 to-transparent w-full" />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <Label>Pixel Style</Label>
          <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Module style">
            {(['square', 'dots', 'rounded'] as const).map(style => (
              <button
                key={style}
                type="button"
                role="radio"
                aria-checked={appearance.moduleStyle === style}
                onClick={() => onChange({ moduleStyle: style })}
                className={`min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl text-sm capitalize transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-violet-400 cursor-pointer
                  ${appearance.moduleStyle === style
                    ? 'cyber-pill-active font-semibold'
                    : 'cyber-button'}`}
              >
                {style}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <Label>Corner Style</Label>
          <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Corner style">
            {(['square', 'dot', 'extra-rounded'] as const).map(style => (
              <button
                key={style}
                type="button"
                role="radio"
                aria-checked={appearance.finderStyle === style}
                onClick={() => onChange({ finderStyle: style })}
                className={`min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl text-sm capitalize transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-violet-400 cursor-pointer
                  ${appearance.finderStyle === style
                    ? 'cyber-pill-active font-semibold'
                    : 'cyber-button'}`}
              >
                {style === 'extra-rounded' ? 'Rounded' : style}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="h-px bg-gradient-to-r from-transparent via-violet-300/18 to-transparent w-full" />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <Label>Error Correction</Label>
          <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Error correction level">
            {(['L', 'M', 'Q', 'H'] as const).map(level => (
              <button
                key={level}
                type="button"
                role="radio"
                aria-checked={appearance.errorCorrectionLevel === level}
                title={`Level ${level}`}
                onClick={() => onChange({ errorCorrectionLevel: level })}
                className={`w-11 h-11 rounded-xl text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-violet-400 flex items-center justify-center cursor-pointer
                  ${appearance.errorCorrectionLevel === level
                    ? 'cyber-pill-active'
                    : 'cyber-button'}`}
              >
                {level}
              </button>
            ))}
          </div>
          <p className="text-xs text-neu-text-muted">Higher levels allow more damage but make the code denser.</p>
        </div>

        <div className="space-y-3">
          <Label htmlFor="logo-file">Center Logo (Optional)</Label>
          {appearance.logoFile && logoPreviewUrl ? (
            <div className="flex items-center gap-4 rounded-xl bg-[#121423] px-4 py-3 shadow-neu-pressed-sm border border-violet-400/25">
              <img
                src={logoPreviewUrl}
                alt="Logo preview"
                className="h-10 w-10 rounded-lg object-cover border border-violet-300/25"
              />
              <span className="text-sm text-[#e6e9f7] truncate flex-1">{appearance.logoFile.name}</span>
              <button
                type="button"
                onClick={handleRemoveLogo}
                className="min-h-[36px] px-2 text-xs text-violet-300 hover:text-rose-300 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded cursor-pointer transition-colors"
              >
                Remove
              </button>
            </div>
          ) : (
            <div
              className={`flex flex-col items-center justify-center gap-2 rounded-xl px-4 py-6 cursor-pointer transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-violet-400 border border-dashed ${
                isDragging
                  ? 'bg-violet-500/15 border-violet-400 text-violet-200 shadow-[0_0_24px_rgba(168,85,247,0.3)]'
                  : 'bg-[#121423]/90 border-violet-400/30 hover:border-violet-400/60 hover:bg-[#16192c] shadow-neu-pressed-sm text-neu-text-muted'
              }`}
              tabIndex={0}
              role="button"
              aria-describedby={logoError ? 'logo-upload-error logo-upload-hint' : 'logo-upload-hint'}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files[0];
                void handleLogoFile(file);
              }}
            >
              <Image className={`h-8 w-8 ${isDragging ? 'text-violet-300' : 'text-violet-400/65'}`} />
              <span className="text-sm text-center">
                {isValidatingLogo ? 'Validating image...' : 'Drop an image here or click to browse'}
              </span>
            </div>
          )}
          <input
            ref={fileInputRef}
            id="logo-file"
            type="file"
            accept={LOGO_FILE_ACCEPT}
            aria-describedby={logoError ? 'logo-upload-error logo-upload-hint' : 'logo-upload-hint'}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              void handleLogoFile(file);
            }}
          />
          <p id="logo-upload-hint" className="text-xs text-neu-text-muted">
            PNG, JPG, WebP, or GIF • Max {MAX_MB} MB, up to {MAX_LOGO_DIMENSION}×{MAX_LOGO_DIMENSION}px
          </p>

          {logoError && (
            <p
              id="logo-upload-error"
              role="alert"
              aria-live="polite"
              className="text-xs font-medium cyber-error-banner px-3 py-2 rounded-xl"
            >
              {logoError}
            </p>
          )}

          {appearance.logoFile && (
            <Slider
              id="logo-size"
              label="Logo Size"
              min={MIN_LOGO_SIZE}
              max={MAX_LOGO_SIZE}
              step={0.05}
              value={appearance.logoSize}
              formatValue={(v) => `${Math.round(v * 100)}%`}
              onValueChange={(val) => onChange({ logoSize: val })}
            />
          )}
        </div>
      </div>
    </div>
  );
}
