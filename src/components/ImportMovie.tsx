import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clapperboard,
  Film,
  Lock,
  UploadCloud,
} from 'lucide-react';
import { LinkedVideoMeta, StudyProject } from '../types/study';
import { formatFileSize, formatTimecode } from '../utils/timecode';

interface ImportMovieProps {
  projects: StudyProject[];
  preselectedReconnectProjectId: string | null;
  onCreateStudyFromVideo: (
    video: LinkedVideoMeta,
    projectDetails: {
      movieTitle: string;
      studyTitle: string;
      director: string;
      cinematographer: string;
      releaseYear: string;
      genre: string;
      description: string;
    }
  ) => void;
  onReconnectVideoToProject: (projectId: string, video: LinkedVideoMeta) => void;
  onCancel: () => void;
}

export const ImportMovie: React.FC<ImportMovieProps> = ({
  projects,
  preselectedReconnectProjectId,
  onCreateStudyFromVideo,
  onReconnectVideoToProject,
  onCancel,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [mode, setMode] = useState<'new' | 'reconnect'>(
    preselectedReconnectProjectId && projects.length > 0 ? 'reconnect' : 'new'
  );
  const [reconnectId, setReconnectId] = useState<string>(
    preselectedReconnectProjectId || projects[0]?.id || ''
  );

  const [inspecting, setInspecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loadedVideo, setLoadedVideo] = useState<LinkedVideoMeta | null>(null);

  const [movieTitle, setMovieTitle] = useState('');
  const [studyTitle, setStudyTitle] = useState('Cinematography Breakdown');
  const [director, setDirector] = useState('');
  const [cinematographer, setCinematographer] = useState('');
  const [releaseYear, setReleaseYear] = useState('');
  const [genre, setGenre] = useState('');
  const [description, setDescription] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const inspectVideoFile = (file: File) => {
    setErrorMsg(null);
    const allowedExt = /\.(mp4|webm|mov|m4v|mkv|ogg)$/i;
    if (!file.type.startsWith('video/') && !allowedExt.test(file.name)) {
      setErrorMsg(
        `Unsupported file "${file.name}". Please select an MP4, WebM, or MOV video file.`
      );
      return;
    }

    setInspecting(true);
    const objectUrl = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.muted = true;
    probe.playsInline = true;

    const cleanup = () => {
      probe.removeAttribute('src');
      probe.load();
    };

    probe.onloadedmetadata = () => {
      if (!Number.isFinite(probe.duration) || probe.duration <= 0 || probe.videoWidth === 0) {
        URL.revokeObjectURL(objectUrl);
        cleanup();
        setInspecting(false);
        setErrorMsg(
          'This video codec or container cannot be decoded by your browser. Try converting to standard H.264 MP4 or VP9 WebM.'
        );
        return;
      }

      const meta: LinkedVideoMeta = {
        objectUrl,
        fileName: file.name,
        fileSize: file.size,
        duration: probe.duration,
        width: probe.videoWidth,
        height: probe.videoHeight,
        mimeType: file.type || 'video/mp4',
      };
      setLoadedVideo(meta);
      if (!movieTitle.trim()) {
        const cleanTitle = file.name
          .replace(/\.[^/.]+$/, '')
          .replace(/[._-]+/g, ' ')
          .trim();
        setMovieTitle(cleanTitle || 'Untitled Film');
      }
      cleanup();
      setInspecting(false);
    };

    probe.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      cleanup();
      setInspecting(false);
      setErrorMsg(
        `Unable to play "${file.name}". The browser may not support this video codec (e.g. HEVC/ProRes). Use MP4 (H.264) or WebM.`
      );
    };

    probe.src = objectUrl;
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) inspectVideoFile(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) inspectVideoFile(file);
    e.target.value = '';
  };

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loadedVideo) return;

    if (mode === 'reconnect' && reconnectId) {
      onReconnectVideoToProject(reconnectId, loadedVideo);
      return;
    }

    onCreateStudyFromVideo(loadedVideo, {
      movieTitle: movieTitle.trim() || 'Untitled Film',
      studyTitle: studyTitle.trim() || 'Cinematography Breakdown',
      director: director.trim(),
      cinematographer: cinematographer.trim(),
      releaseYear: releaseYear.trim(),
      genre: genre.trim(),
      description: description.trim(),
    });
  };

  return (
    <main className="flex-1 relative flex flex-col items-center justify-center p-6 overflow-hidden">
      {/* Subtle Top Film-Strip Background Visual */}
      <div
        className="pointer-events-none select-none w-full max-w-6xl mx-auto grid grid-cols-6 gap-3 opacity-25 mb-8"
        aria-hidden="true"
      >
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={`top-${i}`}
            className="aspect-video bg-surface-secondary border border-outline rounded-xs"
          />
        ))}
      </div>

      {/* Central Editorial Import Card */}
      <section className="w-full max-w-2xl bg-surface-secondary border border-outline rounded p-8 flex flex-col items-center text-center gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[32px] md:text-[48px] leading-[38px] md:leading-[54px] tracking-[-0.5px] font-semibold text-on-surface text-balance">
            STUDY CINEMA. FRAME BY FRAME.
          </h1>
          <p className="font-body text-[13px] leading-[20px] text-on-surface-variant max-w-prose mx-auto">
            Import a movie from your computer and build your own cinematography breakdown.
          </p>
        </div>

        {projects.length > 0 && (
          <div className="inline-flex items-center bg-surface border border-outline rounded-sm p-1 gap-1">
            <button
              type="button"
              onClick={() => setMode('new')}
              className={`px-3 py-1.5 rounded-xs font-label text-[10px] font-semibold uppercase tracking-[1.2px] transition-colors cursor-pointer ${
                mode === 'new'
                  ? 'bg-card text-on-surface'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              New Study
            </button>
            <button
              type="button"
              onClick={() => setMode('reconnect')}
              className={`px-3 py-1.5 rounded-xs font-label text-[10px] font-semibold uppercase tracking-[1.2px] transition-colors cursor-pointer ${
                mode === 'reconnect'
                  ? 'bg-card text-on-surface'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Reconnect to Existing Study
            </button>
          </div>
        )}

        {/* Drag-and-Drop Upload Area */}
        {!loadedVideo ? (
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`w-full border border-dashed rounded p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors ${
              isDragging
                ? 'border-primary bg-card/40'
                : 'border-outline hover:border-primary bg-surface'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp4,.webm,.mov,video/*"
              onChange={handleFileChange}
              className="sr-only"
            />
            <div className="w-12 h-12 rounded-sm bg-card border border-outline flex items-center justify-center text-on-surface">
              <Film className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-title text-[15px] font-semibold text-on-surface">
                {inspecting ? 'Inspecting local video stream...' : 'Drop your local video file here'}
              </span>
              <span className="font-body text-[12px] text-on-surface-variant">
                Supported formats: MP4, WebM, MOV (subject to browser support)
              </span>
            </div>
            <span className="inline-flex items-center justify-center gap-2 px-6 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover transition-colors uppercase tracking-wider mt-1">
              <UploadCloud className="w-4 h-4" aria-hidden="true" />
              <span className="font-label text-[12px] font-semibold">IMPORT MOVIE</span>
            </span>
          </label>
        ) : (
          <form onSubmit={handleLaunch} className="w-full text-left flex flex-col gap-4">
            {/* Loaded File Specs */}
            <div className="bg-surface border border-success/70 rounded-sm p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-success shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="font-title text-[14px] font-semibold text-on-surface truncate">
                    {loadedVideo.fileName}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-on-surface-variant tabular-nums mt-0.5">
                    <span>{formatFileSize(loadedVideo.fileSize)}</span>
                    <span>·</span>
                    <span>{formatTimecode(loadedVideo.duration)}</span>
                    <span>·</span>
                    <span>
                      {loadedVideo.width} × {loadedVideo.height}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(loadedVideo.objectUrl);
                  setLoadedVideo(null);
                }}
                className="px-3 py-1 rounded-sm bg-card border border-outline text-on-surface-variant hover:text-on-surface font-label text-[10px] uppercase cursor-pointer"
              >
                Change File
              </button>
            </div>

            {mode === 'reconnect' && projects.length > 0 ? (
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                  SELECT STUDY TO RECONNECT
                </span>
                <select
                  value={reconnectId}
                  onChange={(e) => setReconnectId(e.target.value)}
                  className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.movieTitle} — {p.studyTitle}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                      MOVIE TITLE *
                    </span>
                    <input
                      type="text"
                      required
                      value={movieTitle}
                      onChange={(e) => setMovieTitle(e.target.value)}
                      className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                      STUDY TITLE
                    </span>
                    <input
                      type="text"
                      value={studyTitle}
                      onChange={(e) => setStudyTitle(e.target.value)}
                      className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                      DIRECTOR
                    </span>
                    <input
                      type="text"
                      value={director}
                      onChange={(e) => setDirector(e.target.value)}
                      placeholder="Optional"
                      className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                      CINEMATOGRAPHER
                    </span>
                    <input
                      type="text"
                      value={cinematographer}
                      onChange={(e) => setCinematographer(e.target.value)}
                      placeholder="Optional"
                      className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                      RELEASE YEAR
                    </span>
                    <input
                      type="text"
                      value={releaseYear}
                      onChange={(e) => setReleaseYear(e.target.value)}
                      placeholder="e.g. 2022"
                      className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-mono text-[12px] focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                      GENRE
                    </span>
                    <input
                      type="text"
                      value={genre}
                      onChange={(e) => setGenre(e.target.value)}
                      placeholder="e.g. Neo-Noir"
                      className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                      STUDY NOTES
                    </span>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Sequence focus"
                      className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-sm bg-card text-on-card border border-outline hover:bg-card-elevated font-label text-[11px] uppercase tracking-wider cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-sm bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover font-label text-[12px] font-semibold uppercase tracking-wider cursor-pointer"
              >
                <Clapperboard className="w-4 h-4" />
                <span>{mode === 'reconnect' ? 'Reconnect & Open Studio' : 'Start Cinematography Study'}</span>
              </button>
            </div>
          </form>
        )}

        {errorMsg && (
          <div className="w-full bg-surface border border-error rounded-sm p-3 flex items-start gap-2.5 text-left text-error">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="font-body text-[12px]">{errorMsg}</span>
          </div>
        )}

        <div className="flex items-center gap-2 text-on-surface-variant">
          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="font-body text-[12px]">
            Files stay on your computer. No cloud uploads, no external URLs, no automated detection.
          </span>
        </div>
      </section>

      {/* Subtle Bottom Film-Strip Visual */}
      <div
        className="pointer-events-none select-none w-full max-w-6xl mx-auto grid grid-cols-6 gap-3 opacity-25 mt-8"
        aria-hidden="true"
      >
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={`bot-${i}`}
            className="aspect-video bg-surface-secondary border border-outline rounded-xs"
          />
        ))}
      </div>
    </main>
  );
};
