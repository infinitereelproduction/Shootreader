import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: 'Space', action: 'Play / Pause video playback' },
  { key: 'Left Arrow', action: 'Step backward 1 frame (-1f)' },
  { key: 'Right Arrow', action: 'Step forward 1 frame (+1f)' },
  { key: 'Shift + Left', action: 'Rewind 5 seconds' },
  { key: 'Shift + Right', action: 'Forward 5 seconds' },
  { key: 'C', action: 'Capture current video frame to timeline' },
  { key: 'F', action: 'Toggle fullscreen cinema player' },
  { key: '?', action: 'Open keyboard shortcuts reference' },
  { key: 'Escape', action: 'Close open dialogs or modals' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
    >
      <div className="w-full max-w-md bg-surface-secondary border border-outline rounded flex flex-col">
        <header className="px-6 py-4 border-b border-outline flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-4 h-4 text-primary" />
            <div>
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant block">
                STUDIO CONTROLS
              </span>
              <h2 id="shortcuts-modal-title" className="font-headline text-[20px] font-medium text-on-surface">
                Keyboard Shortcuts
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="w-8 h-8 rounded-sm bg-surface border border-outline flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-6 flex flex-col divide-y divide-outline-subtle">
          {SHORTCUTS.map((item) => (
            <div key={item.key} className="py-2.5 flex items-center justify-between gap-4">
              <span className="font-body text-[13px] text-on-surface">{item.action}</span>
              <kbd className="px-2.5 py-1 rounded-xs bg-surface border border-outline font-mono text-[11px] text-on-surface shrink-0">
                {item.key}
              </kbd>
            </div>
          ))}
          <p className="pt-4 font-body text-[12px] text-on-surface-variant">
            Shortcuts are automatically paused when typing inside shot analysis fields.
          </p>
        </div>
      </div>
    </div>
  );
};
