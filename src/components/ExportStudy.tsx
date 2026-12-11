import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Film,
  FolderArchive,
} from 'lucide-react';
import { StudyProject, StudyScene, StudyShot } from '../types/study';
import { formatTimecode } from '../utils/timecode';
import {
  exportProjectCsv,
  exportProjectJson,
  exportProjectPdf,
  exportProjectZip,
} from '../services/exporters';

interface ExportStudyProps {
  project: StudyProject;
  scenes: StudyScene[];
  shots: StudyShot[];
  frameUrls: Record<string, string>;
  onBackToStudio: () => void;
}

const SHOTS_PER_PAGE = 2;

export const ExportStudy: React.FC<ExportStudyProps> = ({
  project,
  scenes,
  shots,
  frameUrls,
  onBackToStudio,
}) => {
  const [selectedFormat, setSelectedFormat] = useState<'pdf' | 'csv' | 'json' | 'zip'>('pdf');
  const [exporting, setExporting] = useState<string | null>(null);
  const [completedMsg, setCompletedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewPage, setPreviewPage] = useState(1);

  const analyzedCount = useMemo(
    () => shots.filter((s) => s.analyzed).length,
    [shots]
  );

  const totalPages = Math.max(1, Math.ceil(shots.length / SHOTS_PER_PAGE));
  const safePage = Math.min(previewPage, totalPages);
  const visibleShots = useMemo(() => {
    const start = (safePage - 1) * SHOTS_PER_PAGE;
    return shots.slice(start, start + SHOTS_PER_PAGE);
  }, [shots, safePage]);

  const handleExport = async (type: 'pdf' | 'csv' | 'json' | 'zip') => {
    setSelectedFormat(type);
    setErrorMsg(null);
    setCompletedMsg(null);
    setExporting(type);

    try {
      if (type === 'pdf') {
        await exportProjectPdf(project, shots, frameUrls);
        setCompletedMsg('PDF STUDY REPORT EXPORTED — READY IN DOWNLOADS');
      } else if (type === 'csv') {
        exportProjectCsv(project, shots);
        setCompletedMsg('SHOT BREAKDOWN CSV EXPORTED — READY IN DOWNLOADS');
      } else if (type === 'json') {
        exportProjectJson(project, scenes, shots);
        setCompletedMsg('PROJECT JSON ARCHIVE EXPORTED — READY IN DOWNLOADS');
      } else if (type === 'zip') {
        await exportProjectZip(project, scenes, shots);
        setCompletedMsg('FRAMES & STUDY ZIP EXPORTED — READY IN DOWNLOADS');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Export failed. Please try again.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT: EXPORT FORMATS (5 cols) */}
      <section className="lg:col-span-5 flex flex-col gap-4" aria-label="Export options">
        <div className="flex flex-col gap-1 border-b border-outline pb-4">
          <div className="flex items-center justify-between">
            <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
              LOCAL EXPORT
            </span>
            <button
              type="button"
              onClick={onBackToStudio}
              className="inline-flex items-center gap-1 font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Studio</span>
            </button>
          </div>
          <h1 className="font-headline text-[28px] leading-[34px] font-semibold text-on-surface mt-1">
            Export Study
          </h1>
          <p className="font-body text-[12px] leading-[18px] text-on-surface-variant">
            Generate archival packages directly on your computer. All {shots.length} captured{' '}
            {shots.length === 1 ? 'frame' : 'frames'} and {analyzedCount} completed{' '}
            {analyzedCount === 1 ? 'analysis' : 'analyses'} are ready.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          {/* Option 1: PDF */}
          <article
            className={`bg-card rounded p-4 flex items-start justify-between gap-3 transition-colors ${
              selectedFormat === 'pdf' ? 'border-2 border-primary' : 'border border-outline'
            }`}
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <h2 className="font-title text-[15px] font-semibold text-on-card">
                  Cinematography Study PDF
                </h2>
              </div>
              <p className="font-body text-[12px] text-on-surface-variant">
                Editorial monograph containing movie title, project info, captured thumbnails, shot
                numbers, timestamps, camera details, and personal observations.
              </p>
            </div>
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => handleExport('pdf')}
              className="shrink-0 px-3 py-1.5 rounded-sm bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover uppercase font-label text-[10px] font-semibold tracking-[1.2px] cursor-pointer disabled:opacity-50"
            >
              {exporting === 'pdf' ? 'Building...' : 'Export PDF'}
            </button>
          </article>

          {/* Option 2: CSV */}
          <article
            className={`bg-card rounded p-4 flex items-start justify-between gap-3 transition-colors ${
              selectedFormat === 'csv' ? 'border-2 border-primary' : 'border border-outline'
            }`}
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                <h2 className="font-title text-[15px] font-semibold text-on-card">
                  Shot Breakdown CSV
                </h2>
              </div>
              <p className="font-body text-[12px] text-on-surface-variant">
                Structured spreadsheet of shot numbers, timecodes, shot size, camera angle,
                movement, composition, lighting, and notes.
              </p>
            </div>
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => handleExport('csv')}
              className="shrink-0 px-3 py-1.5 rounded-sm bg-surface-secondary text-on-surface border border-outline hover:border-on-surface-variant uppercase font-label text-[10px] font-semibold tracking-[1.2px] cursor-pointer disabled:opacity-50"
            >
              {exporting === 'csv' ? 'Building...' : 'Export CSV'}
            </button>
          </article>

          {/* Option 3: JSON */}
          <article
            className={`bg-card rounded p-4 flex items-start justify-between gap-3 transition-colors ${
              selectedFormat === 'json' ? 'border-2 border-primary' : 'border border-outline'
            }`}
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                <h2 className="font-title text-[15px] font-semibold text-on-card">
                  Project JSON
                </h2>
              </div>
              <p className="font-body text-[12px] text-on-surface-variant">
                Portable local project archive for backup or reopening in FRAME STUDY on another
                workstation.
              </p>
            </div>
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => handleExport('json')}
              className="shrink-0 px-3 py-1.5 rounded-sm bg-surface-secondary text-on-surface border border-outline hover:border-on-surface-variant uppercase font-label text-[10px] font-semibold tracking-[1.2px] cursor-pointer disabled:opacity-50"
            >
              {exporting === 'json' ? 'Building...' : 'Export JSON'}
            </button>
          </article>

          {/* Option 4: ZIP */}
          <article
            className={`bg-card rounded p-4 flex items-start justify-between gap-3 transition-colors ${
              selectedFormat === 'zip' ? 'border-2 border-primary' : 'border border-outline'
            }`}
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <FolderArchive className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                <h2 className="font-title text-[15px] font-semibold text-on-card">
                  Captured Frames ZIP
                </h2>
              </div>
              <p className="font-body text-[12px] text-on-surface-variant">
                Still sequence named by shot number and timestamp (e.g. Shot_001_00-00-12.png) plus
                project.json and shot-list.csv.
              </p>
            </div>
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => handleExport('zip')}
              className="shrink-0 px-3 py-1.5 rounded-sm bg-surface-secondary text-on-surface border border-outline hover:border-on-surface-variant uppercase font-label text-[10px] font-semibold tracking-[1.2px] cursor-pointer disabled:opacity-50"
            >
              {exporting === 'zip' ? 'Packing...' : 'Export ZIP'}
            </button>
          </article>
        </div>

        {/* Export Completed Status */}
        {completedMsg && (
          <div className="flex items-center justify-between bg-success text-on-success px-4 py-3 rounded-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-label text-[11px] font-semibold uppercase tracking-wider">
                {completedMsg}
              </span>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="bg-surface-secondary border border-error text-error px-4 py-3 rounded-sm font-body text-[12px]">
            {errorMsg}
          </div>
        )}
      </section>

      {/* RIGHT: PDF DOCUMENT PREVIEW (7 cols) */}
      <section
        className="lg:col-span-7 bg-surface-secondary border border-outline rounded p-6 flex flex-col gap-4"
        aria-label="PDF study preview"
      >
        <div className="flex items-center justify-between border-b border-outline pb-3">
          <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
            CINEMATOGRAPHY STUDY PDF PREVIEW
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
              aria-label="Previous preview page"
              className="p-1 rounded-xs bg-surface border border-outline text-on-surface-variant hover:text-on-surface disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
              PAGE {safePage} OF {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPreviewPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next preview page"
              className="p-1 rounded-xs bg-surface border border-outline text-on-surface-variant hover:text-on-surface disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Editorial PDF Page Preview */}
        <div className="bg-surface border border-outline rounded-xs p-6 flex flex-col gap-6">
          <header className="border-b border-outline pb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                FRAME STUDY MONOGRAPH
              </span>
              <h2 className="font-headline text-[26px] leading-[32px] font-semibold text-on-surface mt-1">
                {project.studyTitle.toUpperCase()} — {project.movieTitle.toUpperCase()}
              </h2>
              {(project.director || project.cinematographer) && (
                <p className="font-body text-[12px] text-on-surface-variant mt-1">
                  {[
                    project.director ? `Dir. ${project.director}` : null,
                    project.cinematographer ? `DP ${project.cinematographer}` : null,
                    project.releaseYear || null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
            <div className="text-right">
              <span className="font-mono text-[11px] text-on-surface-variant block tabular-nums">
                {shots.length} CAPTURED {shots.length === 1 ? 'FRAME' : 'FRAMES'}
              </span>
              <span className="font-mono text-[11px] text-on-surface-variant block tabular-nums">
                STUDY DURATION: {formatTimecode(project.studyDurationSeconds)}
              </span>
            </div>
          </header>

          {visibleShots.length === 0 ? (
            <div className="py-12 text-center text-on-surface-variant font-body text-[13px]">
              No shots captured yet. Return to the Analysis Studio to capture frames before exporting.
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-outline-subtle">
              {visibleShots.map((shot) => {
                const thumb = frameUrls[shot.id] || shot.fallbackImageUrl;
                return (
                  <div
                    key={shot.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="sm:col-span-5">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={`Shot ${shot.shotNumber} preview`}
                          referrerPolicy="no-referrer"
                          className="w-full aspect-video object-cover rounded-xs border border-outline bg-surface-secondary"
                        />
                      ) : (
                        <div className="w-full aspect-video rounded-xs border border-outline bg-surface-secondary flex items-center justify-center text-on-surface-variant">
                          <Film className="w-6 h-6" />
                        </div>
                      )}
                    </div>
                    <div className="sm:col-span-7 flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-[12px] font-semibold uppercase text-on-surface">
                          SHOT {shot.shotNumber} — {shot.title.toUpperCase()}
                        </span>
                        <span className="font-mono text-[11px] text-on-surface-variant tabular-nums shrink-0">
                          {shot.timestampDisplay}
                        </span>
                      </div>
                      <span className="font-label text-[10px] font-semibold uppercase tracking-[1.1px] text-on-surface-variant">
                        {shot.shotSize.toUpperCase()} · {shot.cameraAngle.toUpperCase()} ·{' '}
                        {shot.cameraMovement.toUpperCase()} · {shot.lighting.toUpperCase()}
                      </span>
                      <p className="font-body text-[12px] leading-[18px] text-on-surface mt-1">
                        {shot.observations || shot.description || 'No cinematography observations recorded.'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
};
