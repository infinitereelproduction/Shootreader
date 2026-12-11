import React, { useMemo, useRef, useState } from 'react';
import {
  Film,
  Pencil,
  Plus,
  Search,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import { StudyProject, StudyShot } from '../types/study';
import { formatShortDate, formatTimecode } from '../utils/timecode';

interface ProjectLibraryProps {
  projects: StudyProject[];
  allShots: StudyShot[];
  activeProjectId: string | null;
  frameThumbnails: Record<string, string>;
  onOpenProject: (projectId: string) => void;
  onNewStudy: () => void;
  onCreateProjectDirect: () => void;
  onEditProject: (project: StudyProject) => void;
  onExportProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onImportProjectJson: (file: File) => Promise<void>;
}

export const ProjectLibrary: React.FC<ProjectLibraryProps> = ({
  projects,
  allShots,
  activeProjectId,
  frameThumbnails,
  onOpenProject,
  onNewStudy,
  onCreateProjectDirect,
  onEditProject,
  onExportProject,
  onDeleteProject,
  onImportProjectJson,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const stats = useMemo(() => {
    const totalShots = allShots.length;
    const analyzedShots = allShots.filter((s) => s.analyzed).length;
    const totalStudySeconds = projects.reduce(
      (acc, p) => acc + (p.studyDurationSeconds || 0),
      0
    );
    const hours = (totalStudySeconds / 3600).toFixed(1);
    return {
      totalProjects: projects.length,
      totalShots,
      analyzedShots,
      studyHours: hours,
    };
  }, [projects, allShots]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.movieTitle.toLowerCase().includes(q) ||
        p.studyTitle.toLowerCase().includes(q) ||
        p.director.toLowerCase().includes(q) ||
        p.cinematographer.toLowerCase().includes(q)
    );
  }, [projects, searchQuery]);

  const handleJsonChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      await onImportProjectJson(file);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid project JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto p-6 flex flex-col gap-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline pb-5">
        <div className="flex flex-col gap-1">
          <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
            LOCAL ARCHIVE
          </span>
          <h1 className="font-headline text-[28px] leading-[34px] font-semibold text-on-surface">
            Cinematography Studies
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-[12px] text-on-surface-variant mt-1">
            <span className="font-mono tabular-nums text-on-surface">
              {stats.totalProjects} {stats.totalProjects === 1 ? 'Project' : 'Projects'}
            </span>
            <span className="text-outline" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {stats.totalShots} Captured Shots
            </span>
            <span className="text-outline" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {stats.analyzedShots} Analyzed
            </span>
            <span className="text-outline" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {stats.studyHours} Study Hours
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="relative flex items-center w-64">
            <Search
              className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by film or study"
              className="w-full bg-surface-secondary text-on-surface border border-outline rounded-sm pl-9 pr-3 py-2 font-body text-[13px] placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
            />
          </label>

          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleJsonChange}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-sm bg-card text-on-card border border-outline hover:bg-card-elevated transition-colors font-label text-[11px] font-semibold uppercase tracking-wider cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Import JSON</span>
          </button>

          <button
            type="button"
            onClick={onCreateProjectDirect}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-sm bg-card text-on-card border border-outline hover:bg-card-elevated transition-colors font-label text-[11px] font-semibold uppercase tracking-wider cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Blank Study</span>
          </button>

          <button
            type="button"
            onClick={onNewStudy}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover transition-colors uppercase tracking-wider cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span className="font-label text-[12px] font-semibold">NEW STUDY</span>
          </button>
        </div>
      </div>

      {importError && (
        <div className="bg-surface-secondary border border-error rounded-sm px-4 py-3 text-[13px] text-error flex items-center justify-between">
          <span>{importError}</span>
          <button
            type="button"
            onClick={() => setImportError(null)}
            className="font-label text-[11px] uppercase underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Project Cards Grid */}
      {filteredProjects.length === 0 ? (
        <div className="bg-surface-secondary border border-outline rounded p-12 flex flex-col items-center justify-center text-center gap-4">
          <Film className="w-8 h-8 text-on-surface-variant" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-[22px] text-on-surface">
              {searchQuery ? 'No matching studies found' : 'No cinematography studies yet'}
            </h2>
            <p className="font-body text-[13px] text-on-surface-variant max-w-md">
              {searchQuery
                ? `No projects match "${searchQuery}". Try another film title or clear the filter.`
                : 'Import a local movie file to capture your first frames and build a shot-by-shot study.'}
            </p>
          </div>
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="px-4 py-2 rounded-sm bg-card border border-outline text-on-surface font-label text-[11px] uppercase tracking-wider cursor-pointer"
            >
              Clear Filter
            </button>
          ) : (
            <button
              type="button"
              onClick={onNewStudy}
              className="px-5 py-2.5 rounded-sm bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover font-label text-[12px] font-semibold uppercase tracking-wider cursor-pointer"
            >
              Import Local Movie
            </button>
          )}
        </div>
      ) : (
        <section
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch"
          aria-label="Saved cinematography projects"
        >
          {filteredProjects.map((project, idx) => {
            const projectShots = allShots.filter((s) => s.projectId === project.id);
            const analyzedCount = projectShots.filter((s) => s.analyzed).length;
            const isActive = project.id === activeProjectId || (activeProjectId === null && idx === 0);
            const firstShotThumb = projectShots[0]
              ? frameThumbnails[projectShots[0].id] || projectShots[0].fallbackImageUrl
              : undefined;
            const coverSrc =
              (project.coverFrameId && frameThumbnails[project.coverFrameId]) ||
              project.coverImageUrl ||
              firstShotThumb;
            const badgeText =
              project.id === activeProjectId
                ? 'ACTIVE STUDY'
                : project.isActiveBadge && project.isActiveBadge !== 'ACTIVE STUDY'
                ? project.isActiveBadge
                : `STUDY ${String(idx + 1).padStart(2, '0')}`;

            return (
              <article
                key={project.id}
                className={`bg-card text-on-card rounded overflow-hidden flex flex-col border transition-colors ${
                  isActive ? 'border-primary' : 'border-outline'
                }`}
              >
                <div className="w-full aspect-video bg-surface relative overflow-hidden">
                  {coverSrc ? (
                    <img
                      src={coverSrc}
                      alt={`${project.movieTitle} — ${project.studyTitle}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-surface-secondary to-surface text-on-surface-variant">
                      <Film className="w-6 h-6" aria-hidden="true" />
                      <span className="font-mono text-[11px]">
                        {formatTimecode(project.durationSeconds)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-4 flex flex-col gap-3 flex-1">
                  <header className="flex flex-col gap-1">
                    {isActive ? (
                      <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] self-start px-2 py-0.5 rounded-xs bg-surface text-on-surface border border-outline">
                        {badgeText}
                      </span>
                    ) : (
                      <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                        {badgeText}
                      </span>
                    )}
                    <h2 className="font-headline text-[22px] leading-[28px] font-medium text-on-card mt-0.5">
                      {project.movieTitle}
                    </h2>
                    <p className="font-body text-[12px] text-on-surface-variant">
                      {project.studyTitle}
                    </p>
                  </header>

                  <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-outline-subtle">
                    <div>
                      <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant block">
                        CAPTURED
                      </span>
                      <span className="font-mono text-[12px] font-medium text-on-card tabular-nums">
                        {projectShots.length} {projectShots.length === 1 ? 'shot' : 'shots'}
                      </span>
                    </div>
                    <div>
                      <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant block">
                        ANALYZED
                      </span>
                      <span className="font-mono text-[12px] font-medium text-on-card tabular-nums">
                        {analyzedCount} / {projectShots.length}
                      </span>
                    </div>
                    <div>
                      <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant block">
                        CREATED
                      </span>
                      <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                        {formatShortDate(project.createdAt)}
                      </span>
                    </div>
                    <div>
                      <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant block">
                        MODIFIED
                      </span>
                      <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                        {formatShortDate(project.updatedAt)}
                      </span>
                    </div>
                  </div>

                  <footer className="pt-3 border-t border-outline mt-auto flex items-center justify-between gap-2">
                    {confirmDeleteId === project.id ? (
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="font-body text-[11px] text-error">Delete study?</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-sm bg-surface-secondary border border-outline text-[10px] font-label uppercase cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteProject(project.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 rounded-sm bg-error text-on-error text-[10px] font-label uppercase cursor-pointer"
                          >
                            Confirm
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenProject(project.id)}
                          className={`px-3 py-1.5 rounded-sm uppercase font-label text-[10px] font-semibold tracking-[1.2px] transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover'
                              : 'bg-surface-secondary text-on-surface border border-outline hover:border-on-surface-variant'
                          }`}
                        >
                          Open Project
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditProject(project)}
                            aria-label={`Edit ${project.movieTitle}`}
                            className="p-1.5 rounded-sm bg-surface-secondary border border-outline text-on-surface-variant hover:text-on-surface cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onExportProject(project.id)}
                            aria-label={`Export ${project.movieTitle}`}
                            className="p-1.5 rounded-sm bg-surface-secondary border border-outline text-on-surface-variant hover:text-on-surface cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(project.id)}
                            aria-label={`Delete ${project.movieTitle}`}
                            className="p-1.5 rounded-sm bg-surface-secondary border border-outline text-on-surface-variant hover:text-error cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </>
                    )}
                  </footer>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
};
