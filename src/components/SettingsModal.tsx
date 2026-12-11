import React, { useEffect, useState } from 'react';
import { HardDrive, RotateCcw, X } from 'lucide-react';
import { StudioSettings } from '../types/study';
import { formatFileSize } from '../utils/timecode';

interface SettingsModalProps {
  isOpen: boolean;
  settings: StudioSettings;
  onClose: () => void;
  onSave: (settings: StudioSettings) => void;
  onRestoreDemoStudies: () => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  onClose,
  onSave,
  onRestoreDemoStudies,
}) => {
  const [draft, setDraft] = useState<StudioSettings>(settings);
  const [storageUsage, setStorageUsage] = useState<{ usage?: number; quota?: number }>({});
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    setDraft(settings);
    if (isOpen && navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => setStorageUsage({ usage: est.usage, quota: est.quota }))
        .catch(() => {});
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  const handleRestore = async () => {
    setRestoring(true);
    try {
      await onRestoreDemoStudies();
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-lg bg-surface-secondary border border-outline rounded flex flex-col">
        <header className="px-6 py-4 border-b border-outline flex items-center justify-between">
          <div>
            <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant block">
              STUDIO PREFERENCES
            </span>
            <h2 id="settings-modal-title" className="font-headline text-[22px] font-medium text-on-surface">
              Local Workstation Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 rounded-sm bg-surface border border-outline flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                FRAME STEP RATE (FPS)
              </span>
              <select
                value={draft.fps}
                onChange={(e) => setDraft({ ...draft, fps: Number(e.target.value) })}
                className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-mono text-[12px] focus:border-primary focus:outline-none"
              >
                <option value={23.976}>23.976 fps (Cinema)</option>
                <option value={24}>24 fps (Standard Film)</option>
                <option value={25}>25 fps (PAL)</option>
                <option value={29.97}>29.97 fps (NTSC)</option>
                <option value={30}>30 fps</option>
                <option value={60}>60 fps</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                DEFAULT PLAYBACK SPEED
              </span>
              <select
                value={draft.defaultPlaybackSpeed}
                onChange={(e) => setDraft({ ...draft, defaultPlaybackSpeed: Number(e.target.value) })}
                className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-mono text-[12px] focus:border-primary focus:outline-none"
              >
                <option value={0.25}>0.25x</option>
                <option value={0.5}>0.5x</option>
                <option value={0.75}>0.75x</option>
                <option value={1}>1x (Normal)</option>
                <option value={1.5}>1.5x</option>
                <option value={2}>2x</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                FRAME CAPTURE FORMAT
              </span>
              <select
                value={draft.captureFormat}
                onChange={(e) =>
                  setDraft({ ...draft, captureFormat: e.target.value as 'image/png' | 'image/jpeg' })
                }
                className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
              >
                <option value="image/png">PNG (Lossless)</option>
                <option value="image/jpeg">JPEG (Compact)</option>
              </select>
            </label>

            <label className="flex items-center gap-3 pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.autoPauseOnCapture}
                onChange={(e) => setDraft({ ...draft, autoPauseOnCapture: e.target.checked })}
                className="w-4 h-4 accent-primary bg-surface border-outline rounded-xs"
              />
              <span className="font-body text-[13px] text-on-surface">
                Auto-pause video on frame capture
              </span>
            </label>
          </div>

          {/* Local IndexedDB Storage Info */}
          <div className="bg-surface border border-outline rounded-sm p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <HardDrive className="w-4 h-4 text-on-surface-variant shrink-0" />
              <div>
                <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant block">
                  LOCAL INDEXEDDB STORAGE
                </span>
                <span className="font-mono text-[12px] text-on-surface tabular-nums">
                  {storageUsage.usage !== undefined
                    ? `${formatFileSize(storageUsage.usage)} used of ${formatFileSize(storageUsage.quota)}`
                    : 'Browser local storage active'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRestore}
              disabled={restoring}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-card text-on-card border border-outline hover:bg-card-elevated text-[11px] font-label uppercase tracking-wider cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{restoring ? 'Restoring...' : 'Restore Sample Studies'}</span>
            </button>
          </div>

          <footer className="pt-4 border-t border-outline flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-sm bg-card text-on-card border border-outline hover:bg-card-elevated font-label text-[11px] uppercase tracking-wider cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover font-label text-[11px] font-semibold uppercase tracking-wider cursor-pointer"
            >
              Save Settings
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
};
