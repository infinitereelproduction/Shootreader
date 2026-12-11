import React from 'react';
import {
  Clapperboard,
  FolderOpen,
  HardDrive,
  Keyboard,
  Library,
  Save,
  Settings,
  Share2,
} from 'lucide-react';
import { AppView, StudyProject } from '../types/study';

interface TopNavProps {
  currentView: AppView;
  activeProject: StudyProject | null;
  projectCount: number;
  hasLinkedVideo: boolean;
  saveFeedback: boolean;
  onNavigate: (view: AppView) => void;
  onOpenMovieClick: () => void;
  onSaveProjectClick: () => void;
  onOpenShortcuts: () => void;
  onOpenSettings: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  currentView,
  activeProject,
  projectCount,
  hasLinkedVideo,
  saveFeedback,
  onNavigate,
  onOpenMovieClick,
  onSaveProjectClick,
  onOpenShortcuts,
  onOpenSettings,
}) => {
  const canSaveOrExport = Boolean(activeProject) && currentView !== 'import';

  return (
    <header className="bg-surface-secondary border-b border-outline px-4 md:px-6 h-14 flex items-center justify-between gap-4 shrink-0">
      {/* Left: Brand */}
      <button
        type="button"
        onClick={() => onNavigate('library')}
        className="flex items-center gap-3 shrink-0 text-left hover:opacity-90 transition-opacity cursor-pointer"
      >
        <div className="w-8 h-8 rounded-sm bg-primary flex items-center justify-center text-on-primary">
          <Clapperboard className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="flex flex-col">
          <span className="font-label text-[12px] font-semibold uppercase text-on-surface tracking-widest leading-none">
            FRAME STUDY
          </span>
          <span className="font-label text-[10px] font-semibold uppercase text-on-surface-variant tracking-[1.2px] leading-none mt-1 hidden sm:block">
            CINEMATOGRAPHY ANALYSIS STUDIO
          </span>
        </div>
      </button>

      {/* Center: Context Bar */}
      <div className="hidden lg:flex items-center gap-3 bg-surface border border-outline rounded-sm px-4 py-1 max-w-md truncate">
        {currentView === 'library' ? (
          <>
            <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
              PROJECT LIBRARY
            </span>
            <span className="text-outline" aria-hidden="true">
              |
            </span>
            <span className="font-mono text-[11px] text-on-surface tabular-nums">
              {projectCount} {projectCount === 1 ? 'STUDY' : 'STUDIES'}
            </span>
          </>
        ) : currentView === 'import' && !activeProject ? (
          <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
            NO MOVIE LOADED
          </span>
        ) : activeProject ? (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant shrink-0">
                PROJECT
              </span>
              <span className="font-body text-[13px] text-on-surface truncate">
                {activeProject.studyTitle}
              </span>
            </div>
            <span className="text-outline shrink-0" aria-hidden="true">
              |
            </span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant shrink-0">
                FILM
              </span>
              <span className="font-headline text-[18px] font-medium text-on-surface leading-none truncate">
                {activeProject.movieTitle}
              </span>
            </div>
          </>
        ) : (
          <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
            NO MOVIE LOADED
          </span>
        )}
      </div>

      {/* Right: Workspace Actions */}
      <nav className="flex items-center gap-2 shrink-0" aria-label="Workspace actions">
        <span
          className="hidden xl:inline-flex items-center gap-1.5 px-2 py-1 rounded-sm bg-surface border border-outline text-on-surface-variant mr-1"
          title={hasLinkedVideo ? 'Local movie connected in browser memory' : 'All studies stored locally in IndexedDB'}
        >
          <HardDrive className="w-3 h-3 text-success" aria-hidden="true" />
          <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px]">
            LOCAL MODE
          </span>
        </span>

        {currentView !== 'library' && (
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-card text-on-card border border-outline hover:bg-card-elevated transition-colors cursor-pointer"
          >
            <Library className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] whitespace-nowrap">
              Library
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenMovieClick}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border transition-colors cursor-pointer ${
            currentView === 'import'
              ? 'bg-primary text-on-primary border-primary'
              : 'bg-card text-on-card border-outline hover:bg-card-elevated'
          }`}
        >
          <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] whitespace-nowrap">
            Open Movie
          </span>
        </button>

        <button
          type="button"
          disabled={!canSaveOrExport}
          onClick={onSaveProjectClick}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border transition-colors ${
            !canSaveOrExport
              ? 'bg-surface-secondary text-on-surface-variant border-outline-subtle cursor-not-allowed opacity-60'
              : saveFeedback
              ? 'bg-success text-on-success border-success cursor-pointer'
              : 'bg-card text-on-card border-outline hover:bg-card-elevated cursor-pointer'
          }`}
        >
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] whitespace-nowrap">
            {saveFeedback ? 'Saved' : 'Save Project'}
          </span>
        </button>

        <button
          type="button"
          disabled={!canSaveOrExport}
          onClick={() => onNavigate(currentView === 'export' ? 'studio' : 'export')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border transition-colors ${
            !canSaveOrExport
              ? 'bg-surface-secondary text-on-surface-variant border-outline-subtle cursor-not-allowed opacity-60'
              : currentView === 'export'
              ? 'bg-primary text-on-primary border-primary cursor-pointer'
              : 'bg-card text-on-card border-outline hover:bg-card-elevated cursor-pointer'
          }`}
        >
          <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] whitespace-nowrap">
            Export Study
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenShortcuts}
          aria-label="Keyboard Shortcuts"
          title="Keyboard Shortcuts (?)"
          className="inline-flex items-center justify-center w-8 h-8 rounded-sm bg-surface text-on-surface border border-outline hover:bg-card-elevated transition-colors cursor-pointer"
        >
          <Keyboard className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          title="Studio Settings"
          className="inline-flex items-center justify-center w-8 h-8 rounded-sm bg-surface text-on-surface border border-outline hover:bg-card-elevated transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4" aria-hidden="true" />
        </button>
      </nav>
    </header>
  );
};
