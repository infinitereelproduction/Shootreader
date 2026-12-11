import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Copy,
  Film,
  FolderOpen,
  Grid3X3,
  Layers,
  Maximize2,
  Minimize2,
  NotebookPen,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Trash2,
  View,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CAMERA_ANGLES,
  CAMERA_MOVEMENTS,
  COMPOSITION_TYPES,
  CameraAngle,
  CameraMovement,
  CompositionType,
  FOCUS_TYPES,
  FocusType,
  LIGHTING_TYPES,
  LightingType,
  LinkedVideoMeta,
  OBSERVATION_PROMPTS,
  SHOT_SIZES,
  ShotSize,
  StudioSettings,
  StudyProject,
  StudyScene,
  StudyShot,
} from '../types/study';
import { formatTimecode, parseTimecode } from '../utils/timecode';

interface AnalysisStudioProps {
  project: StudyProject;
  scenes: StudyScene[];
  shots: StudyShot[];
  frameUrls: Record<string, string>;
  linkedVideo: LinkedVideoMeta | null;
  settings: StudioSettings;
  onCaptureFrame: (
    blob: Blob,
    mimeType: string,
    width: number,
    height: number,
    timestampSeconds: number
  ) => Promise<StudyShot | null>;
  onAddNoteShot: (timestampSeconds: number) => Promise<StudyShot | null>;
  onSaveShot: (shot: StudyShot) => Promise<void>;
  onDeleteShot: (shotId: string) => Promise<void>;
  onDuplicateShot: (shot: StudyShot) => Promise<void>;
  onReorderShots: (reordered: StudyShot[]) => Promise<void>;
  onBatchMoveScene: (shotIds: string[], sceneId: string) => Promise<void>;
  onBatchMarkAnalyzed: (shotIds: string[], analyzed: boolean) => Promise<void>;
  onBatchDeleteShots: (shotIds: string[]) => Promise<void>;
  onOpenSceneManager: () => void;
  onReconnectMovie: () => void;
}

const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.5, 2];

export const AnalysisStudio: React.FC<AnalysisStudioProps> = ({
  project,
  scenes,
  shots,
  frameUrls,
  linkedVideo,
  settings,
  onCaptureFrame,
  onAddNoteShot,
  onSaveShot,
  onDeleteShot,
  onDuplicateShot,
  onReorderShots,
  onBatchMoveScene,
  onBatchMarkAnalyzed,
  onBatchDeleteShots,
  onOpenSceneManager,
  onReconnectMovie,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerWrapperRef = useRef<HTMLDivElement>(null);
  const observationsRef = useRef<HTMLTextAreaElement>(null);
  const scrubberRef = useRef<HTMLDivElement>(null);

  const [selectedShotId, setSelectedShotId] = useState<string | null>(
    shots[0]?.id ?? null
  );
  const [draft, setDraft] = useState<StudyShot | null>(shots[0] ?? null);
  const [saveBadge, setSaveBadge] = useState<'EDITING' | 'SAVED' | 'ANALYZED'>('EDITING');

  // Video playback states
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(shots[0]?.timestampSeconds ?? 0);
  const [duration, setDuration] = useState(
    linkedVideo?.duration || project.durationSeconds || 0
  );
  const [playbackRate, setPlaybackRate] = useState(settings.defaultPlaybackSpeed || 1);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [captureToast, setCaptureToast] = useState<string | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);

  // Timeline view & filtering
  const [timelineMode, setTimelineMode] = useState<'timeline' | 'grid'>('grid');
  const [sceneFilterId, setSceneFilterId] = useState<string>('all');
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchSceneTarget, setBatchSceneTarget] = useState<string>(scenes[0]?.id ?? '');

  // Keep selectedShotId synced if shots change
  useEffect(() => {
    if (shots.length === 0) {
      setSelectedShotId(null);
      setDraft(null);
      return;
    }
    const existing = shots.find((s) => s.id === selectedShotId);
    if (!existing) {
      setSelectedShotId(shots[0].id);
      setDraft({ ...shots[0] });
    } else {
      setDraft({ ...existing });
    }
  }, [shots, selectedShotId]);

  useEffect(() => {
    if (scenes.length > 0 && !scenes.some((s) => s.id === batchSceneTarget)) {
      setBatchSceneTarget(scenes[0].id);
    }
  }, [scenes, batchSceneTarget]);

  // Sync duration when linkedVideo changes
  useEffect(() => {
    setVideoError(null);
    setIsPlaying(false);
    if (linkedVideo) {
      setDuration(linkedVideo.duration);
    } else {
      setDuration(project.durationSeconds || 0);
    }
  }, [linkedVideo, project.durationSeconds]);

  // Apply playbackRate & volume to video element
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, linkedVideo]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume;
      videoRef.current.muted = isMuted;
    }
  }, [volume, isMuted, linkedVideo]);

  // Frame-accurate tracking via requestVideoFrameCallback when available
  useEffect(() => {
    const vid = videoRef.current as (HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number;
      cancelVideoFrameCallback?: (id: number) => void;
    }) | null;
    if (!vid || !linkedVideo) return;

    let rafHandle: number | null = null;
    let active = true;

    const tick = (_now: number, meta: { mediaTime: number }) => {
      if (!active) return;
      setCurrentTime(meta.mediaTime);
      if (vid.requestVideoFrameCallback) {
        rafHandle = vid.requestVideoFrameCallback(tick);
      }
    };

    if (vid.requestVideoFrameCallback) {
      rafHandle = vid.requestVideoFrameCallback(tick);
    }

    return () => {
      active = false;
      if (rafHandle !== null && vid.cancelVideoFrameCallback) {
        vid.cancelVideoFrameCallback(rafHandle);
      }
    };
  }, [linkedVideo]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const seekTo = useCallback(
    (targetSeconds: number) => {
      const maxDur = duration || 0;
      const clamped = Math.max(0, maxDur > 0 ? Math.min(targetSeconds, maxDur) : targetSeconds);
      setCurrentTime(clamped);
      if (videoRef.current && linkedVideo) {
        videoRef.current.currentTime = clamped;
      }
    },
    [duration, linkedVideo]
  );

  const togglePlay = useCallback(() => {
    const vid = videoRef.current;
    if (!vid || !linkedVideo) return;
    if (vid.paused) {
      vid.play().catch((err) => {
        setVideoError(err instanceof Error ? err.message : 'Unable to play video');
      });
    } else {
      vid.pause();
    }
  }, [linkedVideo]);

  const stepFrame = useCallback(
    (direction: -1 | 1) => {
      const vid = videoRef.current;
      if (vid && !vid.paused) {
        vid.pause();
      }
      const frameDuration = 1 / (settings.fps || 24);
      const baseTime = vid && linkedVideo ? vid.currentTime : currentTime;
      seekTo(baseTime + direction * frameDuration);
    },
    [settings.fps, linkedVideo, currentTime, seekTo]
  );

  const stepSeconds = useCallback(
    (delta: number) => {
      const vid = videoRef.current;
      const baseTime = vid && linkedVideo ? vid.currentTime : currentTime;
      seekTo(baseTime + delta);
    },
    [linkedVideo, currentTime, seekTo]
  );

  const toggleFullscreen = useCallback(() => {
    const el = playerWrapperRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleCapture = useCallback(async () => {
    setCaptureError(null);
    const vid = videoRef.current;
    if (!vid || !linkedVideo) {
      setCaptureError('Load a local movie file first to extract a live video frame.');
      return;
    }

    if (vid.readyState < 2 || vid.videoWidth === 0 || vid.videoHeight === 0) {
      setCaptureError('Video frame is not ready yet. Wait a moment or seek to a valid frame.');
      return;
    }

    if (settings.autoPauseOnCapture && !vid.paused) {
      vid.pause();
    }

    try {
      const canvas = document.createElement('canvas');
      canvas.width = vid.videoWidth;
      canvas.height = vid.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setCaptureError('Canvas 2D context unavailable in this browser.');
        return;
      }
      ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);

      const mime = settings.captureFormat || 'image/png';
      const quality = mime === 'image/jpeg' ? settings.jpegQuality : undefined;

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), mime, quality)
      );

      if (!blob) {
        setCaptureError('Unable to export frame image from video canvas.');
        return;
      }

      const created = await onCaptureFrame(
        blob,
        mime,
        canvas.width,
        canvas.height,
        vid.currentTime
      );
      if (created) {
        setSelectedShotId(created.id);
        setDraft({ ...created });
        setSaveBadge('EDITING');
        setCaptureToast('FRAME CAPTURED TO TIMELINE');
        setTimeout(() => setCaptureToast(null), 2200);
      }
    } catch (err) {
      setCaptureError(
        err instanceof Error
          ? err.message
          : 'Failed to capture frame from local video stream.'
      );
    }
  }, [linkedVideo, settings, onCaptureFrame]);

  // Keyboard shortcuts (disabled while typing inside form inputs)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowLeft' && e.shiftKey) {
        e.preventDefault();
        stepSeconds(-5);
      } else if (e.key === 'ArrowRight' && e.shiftKey) {
        e.preventDefault();
        stepSeconds(5);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepFrame(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepFrame(1);
      } else if (e.key.toLowerCase() === 'c' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleCapture();
      } else if (e.key.toLowerCase() === 'f' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        toggleFullscreen();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, stepFrame, stepSeconds, handleCapture, toggleFullscreen]);

  const handleSelectShot = (shot: StudyShot) => {
    setSelectedShotId(shot.id);
    setDraft({ ...shot });
    setSaveBadge(shot.analyzed ? 'ANALYZED' : 'EDITING');
    seekTo(shot.timestampSeconds);
  };

  const handleScrubberClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!scrubberRef.current || duration <= 0) return;
    const rect = scrubberRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    seekTo(ratio * duration);
  };

  const handleSaveDraft = async () => {
    if (!draft) return;
    const matchedScene = scenes.find((sc) => sc.id === draft.sceneId);
    const parsedTc = parseTimecode(draft.timestampDisplay);
    const updatedShot: StudyShot = {
      ...draft,
      sceneName: matchedScene ? matchedScene.name : draft.sceneName,
      timestampSeconds: parsedTc,
      timestampDisplay: formatTimecode(parsedTc),
      updatedAt: new Date().toISOString(),
    };
    await onSaveShot(updatedShot);
    setSaveBadge('SAVED');
    setTimeout(() => {
      setSaveBadge(updatedShot.analyzed ? 'ANALYZED' : 'EDITING');
    }, 1800);
  };

  const updateDraftField = <K extends keyof StudyShot>(key: K, value: StudyShot[K]) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
    setSaveBadge('EDITING');
  };

  const insertObservationPrompt = (promptText: string) => {
    if (!draft) return;
    const prefix = draft.observations.trim() ? `${draft.observations.trim()}\n\n` : '';
    updateDraftField('observations', `${prefix}${promptText}\n`);
    setTimeout(() => observationsRef.current?.focus(), 20);
  };

  const filteredShots = useMemo(() => {
    if (sceneFilterId === 'all') return shots;
    return shots.filter((s) => s.sceneId === sceneFilterId);
  }, [shots, sceneFilterId]);

  const recentCaptures = useMemo(() => {
    return [...shots]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6);
  }, [shots]);

  const currentShotIndex = useMemo(() => {
    const idx = shots.findIndex((s) => s.id === selectedShotId);
    return idx >= 0 ? idx + 1 : 0;
  }, [shots, selectedShotId]);

  const analyzedCount = useMemo(
    () => shots.filter((s) => s.analyzed).length,
    [shots]
  );

  const progressPct = useMemo(() => {
    if (shots.length === 0) return 0;
    return Math.round((currentShotIndex / shots.length) * 100);
  }, [currentShotIndex, shots.length]);

  const activePreviewUrl = useMemo(() => {
    if (!draft) return undefined;
    return frameUrls[draft.id] || draft.fallbackImageUrl;
  }, [draft, frameUrls]);

  const scrubberPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const moveShot = async (shotId: string, dir: -1 | 1) => {
    const idx = shots.findIndex((s) => s.id === shotId);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= shots.length) return;
    const copy = [...shots];
    const [removed] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, removed);
    const reindexed = copy.map((s, i) => ({
      ...s,
      order: i + 1,
      shotNumber: String(i + 1).padStart(2, '0'),
    }));
    await onReorderShots(reindexed);
  };

  const toggleMultiId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* PROJECT PROGRESS HEADER */}
      <section
        className="bg-surface-secondary border-b border-outline px-4 md:px-6 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0"
        aria-label="Project progress and statistics"
      >
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
              CURRENT SHOT:
            </span>
            <span className="font-mono text-[12px] font-medium text-on-surface tabular-nums">
              {String(currentShotIndex).padStart(2, '0')} / {String(shots.length).padStart(2, '0')}
            </span>
          </div>
          <div className="w-32 h-1.5 bg-surface rounded-full overflow-hidden border border-outline">
            <div
              className="h-full bg-primary transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {draft && (
            <div className="hidden sm:flex items-center gap-2">
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                SELECTED SHOT SIZE:
              </span>
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] px-2 py-0.5 rounded-xs bg-card border border-outline text-on-surface">
                {draft.shotSize}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[12px] font-medium text-on-surface tabular-nums">
              {shots.length}
            </span>
            <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
              Captured Frames
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenSceneManager}
            className="flex items-center gap-1.5 hover:text-primary transition-colors cursor-pointer"
          >
            <span className="font-mono text-[12px] font-medium text-on-surface tabular-nums">
              {scenes.length}
            </span>
            <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant underline decoration-outline underline-offset-4">
              Scenes
            </span>
          </button>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[12px] font-medium text-on-surface tabular-nums">
              {analyzedCount}
            </span>
            <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
              Analyzed Shots
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[12px] font-medium text-on-surface tabular-nums">
              {formatTimecode(project.studyDurationSeconds)}
            </span>
            <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
              Study Duration
            </span>
          </div>
        </div>
      </section>

      {/* MAIN WORKSPACE SPLIT: LEFT (VIDEO + TIMELINE) / RIGHT (SHOT ANALYSIS PANEL) */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* LEFT/CENTER WORKSPACE */}
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col border-b lg:border-b-0 lg:border-r border-outline min-w-0">
          {/* VIDEO PLAYER WORKSPACE */}
          <section
            className="bg-surface p-4 md:p-6 flex flex-col gap-3 border-b border-outline"
            aria-label="Video player workspace"
          >
            {/* 16:9 Cinema Frame */}
            <div
              ref={playerWrapperRef}
              className="relative w-full max-w-4xl mx-auto aspect-video bg-surface-secondary border border-outline rounded-xs overflow-hidden flex items-center justify-center"
            >
              {linkedVideo ? (
                <video
                  ref={videoRef}
                  src={linkedVideo.objectUrl}
                  playsInline
                  preload="auto"
                  onClick={togglePlay}
                  onLoadedMetadata={() => {
                    if (videoRef.current) {
                      setDuration(videoRef.current.duration);
                      if (currentTime > 0 && currentTime < videoRef.current.duration) {
                        videoRef.current.currentTime = currentTime;
                      }
                    }
                  }}
                  onTimeUpdate={() => {
                    if (videoRef.current) {
                      setCurrentTime(videoRef.current.currentTime);
                    }
                  }}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                  onError={() =>
                    setVideoError('Video playback failed. Try another MP4/WebM local file.')
                  }
                  className="w-full h-full object-contain bg-black cursor-pointer"
                />
              ) : activePreviewUrl ? (
                <img
                  src={activePreviewUrl}
                  alt={draft ? `Shot ${draft.shotNumber}: ${draft.title}` : 'Study frame'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 text-on-surface-variant p-6 text-center">
                  <Film className="w-10 h-10" aria-hidden="true" />
                  <p className="font-body text-[13px] max-w-sm">
                    No local movie connected to this study yet. Load a video file to play and capture live frames.
                  </p>
                  <button
                    type="button"
                    onClick={onReconnectMovie}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-hover font-label text-[11px] font-semibold uppercase tracking-wider cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Load Local Movie</span>
                  </button>
                </div>
              )}

              {/* Top-left status indicator */}
              <div className="absolute top-3 left-3 flex items-center gap-2 bg-surface/90 border border-outline px-2.5 py-1 rounded-xs pointer-events-none">
                <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface">
                  {linkedVideo ? (isPlaying ? 'PLAYING' : 'PAUSED') : 'STILL PREVIEW'}
                </span>
                <span className="text-outline">·</span>
                <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                  {formatTimecode(currentTime)}
                </span>
              </div>

              {/* Reconnect pill when viewing saved stills without an active video file */}
              {!linkedVideo && activePreviewUrl && (
                <button
                  type="button"
                  onClick={onReconnectMovie}
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 bg-surface/90 hover:bg-card border border-outline px-3 py-1.5 rounded-xs text-on-surface font-label text-[10px] font-semibold uppercase tracking-[1.2px] cursor-pointer transition-colors"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-primary" />
                  <span>Load / Reconnect Movie</span>
                </button>
              )}

              {/* Capture confirmation toast */}
              {captureToast && (
                <div className="absolute top-3 right-3 inline-flex items-center gap-1.5 bg-success text-on-success px-3 py-1.5 rounded-xs">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px]">
                    {captureToast}
                  </span>
                </div>
              )}
            </div>

            {videoError && (
              <div className="w-full max-w-4xl mx-auto bg-surface-secondary border border-error rounded-sm px-3 py-2 flex items-center gap-2 text-error text-[12px]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{videoError}</span>
              </div>
            )}

            {captureError && (
              <div className="w-full max-w-4xl mx-auto bg-surface-secondary border border-warning rounded-sm px-3 py-2 flex items-center justify-between gap-2 text-warning text-[12px]">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{captureError}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!linkedVideo && (
                    <button
                      type="button"
                      onClick={onReconnectMovie}
                      className="px-2.5 py-1 rounded-xs bg-primary text-on-primary font-label text-[10px] uppercase cursor-pointer"
                    >
                      Open Movie
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCaptureError(null)}
                    className="font-label text-[10px] uppercase underline cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {/* Scrubber & Transport Controls */}
            <div className="w-full max-w-4xl mx-auto flex flex-col gap-2">
              {/* Progress Bar */}
              <div className="flex items-center gap-3">
                <span className="font-mono text-[12px] font-medium text-on-surface tabular-nums w-16">
                  {formatTimecode(currentTime)}
                </span>
                <div
                  ref={scrubberRef}
                  onClick={handleScrubberClick}
                  role="slider"
                  aria-label="Video timeline scrubber"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(duration)}
                  aria-valuenow={Math.round(currentTime)}
                  tabIndex={0}
                  className="relative flex-1 h-2.5 bg-surface-secondary border border-outline rounded-full cursor-pointer"
                >
                  <div
                    className="absolute left-0 top-0 h-full bg-primary rounded-full pointer-events-none"
                    style={{ width: `${scrubberPct}%` }}
                  />
                  {/* Shot timestamp markers on timeline */}
                  {duration > 0 &&
                    shots.map((s) => {
                      const pos = Math.min(100, Math.max(0, (s.timestampSeconds / duration) * 100));
                      return (
                        <span
                          key={s.id}
                          title={`Shot ${s.shotNumber} · ${s.timestampDisplay}`}
                          style={{ left: `${pos}%` }}
                          className="absolute top-0 bottom-0 w-0.5 bg-on-surface/50 pointer-events-none"
                        />
                      );
                    })}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 bg-on-surface border border-surface rounded-full pointer-events-none"
                    style={{ left: `${scrubberPct}%` }}
                  />
                </div>
                <span className="font-mono text-[12px] font-medium text-on-surface-variant tabular-nums w-16 text-right">
                  {formatTimecode(duration)}
                </span>
              </div>

              {/* Transport Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {/* Left Transport */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => stepSeconds(-5)}
                    aria-label="Rewind 5 seconds"
                    title="Rewind 5s (Shift + Left)"
                    className="inline-flex items-center justify-center h-8 px-2.5 rounded-sm bg-surface-secondary text-on-surface border border-outline hover:bg-card-elevated cursor-pointer gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="font-mono text-[10px]">5s</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepFrame(-1)}
                    aria-label="Previous frame"
                    title="Previous frame (Left Arrow)"
                    className="inline-flex items-center justify-center h-8 px-2.5 rounded-sm bg-surface-secondary text-on-surface border border-outline hover:bg-card-elevated cursor-pointer gap-1"
                  >
                    <SkipBack className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="font-mono text-[11px]">-1f</span>
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    disabled={!linkedVideo}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    title="Play / Pause (Space)"
                    className={`inline-flex items-center justify-center w-9 h-8 rounded-sm border transition-colors ${
                      linkedVideo
                        ? 'bg-card text-on-card border-outline hover:bg-card-elevated cursor-pointer'
                        : 'bg-surface-secondary text-on-surface-variant border-outline-subtle cursor-not-allowed opacity-60'
                    }`}
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Play className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => stepFrame(1)}
                    aria-label="Next frame"
                    title="Next frame (Right Arrow)"
                    className="inline-flex items-center justify-center h-8 px-2.5 rounded-sm bg-surface-secondary text-on-surface border border-outline hover:bg-card-elevated cursor-pointer gap-1"
                  >
                    <span className="font-mono text-[11px]">+1f</span>
                    <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepSeconds(5)}
                    aria-label="Forward 5 seconds"
                    title="Forward 5s (Shift + Right)"
                    className="inline-flex items-center justify-center h-8 px-2.5 rounded-sm bg-surface-secondary text-on-surface border border-outline hover:bg-card-elevated cursor-pointer gap-1"
                  >
                    <span className="font-mono text-[10px]">5s</span>
                    <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Center Capture Actions */}
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCapture}
                    title="Capture active frame (C)"
                    className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover transition-colors uppercase tracking-wider cursor-pointer"
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    <span className="font-label text-[12px] font-semibold whitespace-nowrap">
                      CAPTURE FRAME
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (draft) {
                        observationsRef.current?.focus();
                      } else {
                        const s = await onAddNoteShot(currentTime);
                        if (s) setSelectedShotId(s.id);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm bg-card text-on-card border border-outline hover:bg-card-elevated transition-colors uppercase tracking-wider cursor-pointer"
                  >
                    <NotebookPen className="w-4 h-4" aria-hidden="true" />
                    <span className="font-label text-[12px] font-semibold whitespace-nowrap">
                      ADD SHOT NOTE
                    </span>
                  </button>
                </div>

                {/* Right Speed / Volume / Fullscreen */}
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center bg-surface-secondary border border-outline rounded-sm p-0.5">
                    {SPEED_OPTIONS.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => setPlaybackRate(rate)}
                        className={`px-1.5 py-0.5 font-mono text-[11px] rounded-xs transition-colors cursor-pointer ${
                          playbackRate === rate
                            ? 'bg-card text-on-surface font-medium'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                  <div className="inline-flex items-center gap-1 bg-surface-secondary border border-outline rounded-sm px-1.5 h-8">
                    <button
                      type="button"
                      onClick={() => setIsMuted((m) => !m)}
                      aria-label={isMuted ? 'Unmute' : 'Mute'}
                      className="text-on-surface hover:text-primary cursor-pointer"
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={isMuted ? 0 : volume}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setVolume(v);
                        if (v > 0 && isMuted) setIsMuted(false);
                      }}
                      aria-label="Volume level"
                      className="w-12 accent-primary cursor-pointer hidden sm:block"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label="Fullscreen"
                    title="Fullscreen (F)"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-sm bg-surface-secondary text-on-surface border border-outline hover:bg-card-elevated cursor-pointer"
                  >
                    {isFullscreen ? (
                      <Minimize2 className="w-4 h-4" />
                    ) : (
                      <Maximize2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* CINEMATOGRAPHY SHOT TIMELINE */}
          <section
            className="bg-surface-secondary p-4 md:p-6 flex-1 flex flex-col gap-4"
            aria-label="Cinematography shot timeline"
          >
            {/* Timeline Header + Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-headline text-[22px] leading-[28px] font-medium text-on-surface">
                  Cinematography Shot Timeline
                </h2>
                <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] px-2 py-0.5 rounded-xs bg-surface border border-outline text-on-surface-variant">
                  CHRONOLOGICAL
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={sceneFilterId}
                  onChange={(e) => setSceneFilterId(e.target.value)}
                  aria-label="Filter by scene"
                  className="bg-surface text-on-surface border border-outline rounded-sm px-2.5 py-1.5 font-body text-[12px] focus:border-primary focus:outline-none"
                >
                  <option value="all">All Scenes ({shots.length})</option>
                  {scenes.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.name} ({shots.filter((s) => s.sceneId === sc.id).length})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={onOpenSceneManager}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-surface text-on-surface-variant border border-outline hover:text-on-surface cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px]">
                    Scenes
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMultiSelectMode((m) => !m);
                    setSelectedIds([]);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border transition-colors cursor-pointer ${
                    multiSelectMode
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-surface text-on-surface-variant border-outline hover:text-on-surface'
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px]">
                    Select Multiple
                  </span>
                </button>

                <div className="inline-flex items-center bg-surface border border-outline rounded-sm p-0.5">
                  <button
                    type="button"
                    onClick={() => setTimelineMode('timeline')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xs transition-colors cursor-pointer ${
                      timelineMode === 'timeline'
                        ? 'bg-card text-on-surface'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <View className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px]">
                      Timeline
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimelineMode('grid')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xs transition-colors cursor-pointer ${
                      timelineMode === 'grid'
                        ? 'bg-card text-on-surface'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <Grid3X3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px]">
                      Grid
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Batch Action Bar when Select Multiple is Active */}
            {multiSelectMode && (
              <div className="bg-surface border border-primary/60 rounded-sm px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-[12px] text-on-surface tabular-nums">
                  {selectedIds.length} selected
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={batchSceneTarget}
                    onChange={(e) => setBatchSceneTarget(e.target.value)}
                    className="bg-surface-secondary text-on-surface border border-outline rounded-sm px-2.5 py-1 font-body text-[12px]"
                  >
                    {scenes.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        Move to: {sc.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={selectedIds.length === 0 || !batchSceneTarget}
                    onClick={async () => {
                      await onBatchMoveScene(selectedIds, batchSceneTarget);
                      setSelectedIds([]);
                    }}
                    className="px-3 py-1 rounded-sm bg-card border border-outline text-on-surface font-label text-[10px] uppercase disabled:opacity-40 cursor-pointer"
                  >
                    Move Scene
                  </button>
                  <button
                    type="button"
                    disabled={selectedIds.length === 0}
                    onClick={async () => {
                      await onBatchMarkAnalyzed(selectedIds, true);
                      setSelectedIds([]);
                    }}
                    className="px-3 py-1 rounded-sm bg-card border border-outline text-on-surface font-label text-[10px] uppercase disabled:opacity-40 cursor-pointer"
                  >
                    Mark Analyzed
                  </button>
                  <button
                    type="button"
                    disabled={selectedIds.length === 0}
                    onClick={async () => {
                      await onBatchDeleteShots(selectedIds);
                      setSelectedIds([]);
                    }}
                    className="px-3 py-1 rounded-sm bg-error text-on-error font-label text-[10px] uppercase disabled:opacity-40 cursor-pointer"
                  >
                    Delete Selected
                  </button>
                </div>
              </div>
            )}

            {/* Recent Captures Strip (Newest First) */}
            {recentCaptures.length > 0 && (
              <div className="bg-surface border border-outline rounded-sm px-3 py-2 flex items-center gap-3 overflow-x-auto">
                <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant shrink-0">
                  RECENT CAPTURES
                </span>
                <div className="flex items-center gap-2">
                  {recentCaptures.map((s) => {
                    const thumb = frameUrls[s.id] || s.fallbackImageUrl;
                    const isSel = s.id === selectedShotId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSelectShot(s)}
                        className={`flex items-center gap-2 px-2 py-1 rounded-xs bg-card border transition-colors shrink-0 cursor-pointer ${
                          isSel ? 'border-primary' : 'border-outline hover:border-primary'
                        }`}
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={`Shot ${s.shotNumber}`}
                            referrerPolicy="no-referrer"
                            className="w-10 h-6 object-cover rounded-xs bg-surface"
                          />
                        ) : (
                          <div className="w-10 h-6 bg-surface rounded-xs flex items-center justify-center">
                            <Film className="w-3 h-3 text-on-surface-variant" />
                          </div>
                        )}
                        <span className="font-mono text-[11px] text-on-surface tabular-nums">
                          SHOT {s.shotNumber} · {s.timestampDisplay}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Shot Cards (Filmstrip Horizontal or Grid) */}
            {filteredShots.length === 0 ? (
              <div className="bg-surface border border-dashed border-outline rounded p-8 flex flex-col items-center justify-center text-center gap-3">
                <Camera className="w-7 h-7 text-on-surface-variant" />
                <p className="font-body text-[13px] text-on-surface-variant max-w-md">
                  No shots captured in this view yet. Play your local movie and click{' '}
                  <strong className="text-on-surface">CAPTURE FRAME</strong> or press{' '}
                  <kbd className="px-1.5 py-0.5 bg-card border border-outline rounded-xs font-mono text-[11px]">
                    C
                  </kbd>{' '}
                  to log a frame.
                </p>
              </div>
            ) : (
              <div
                className={
                  timelineMode === 'timeline'
                    ? 'flex items-stretch gap-4 overflow-x-auto pb-2'
                    : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch'
                }
              >
                {filteredShots.map((shot) => {
                  const thumb = frameUrls[shot.id] || shot.fallbackImageUrl;
                  const isSel = shot.id === selectedShotId;
                  const isChecked = selectedIds.includes(shot.id);

                  return (
                    <article
                      key={shot.id}
                      onClick={() => {
                        if (multiSelectMode) {
                          toggleMultiId(shot.id);
                        } else {
                          handleSelectShot(shot);
                        }
                      }}
                      className={`bg-card text-on-card rounded overflow-hidden flex flex-col cursor-pointer transition-colors ${
                        timelineMode === 'timeline' ? 'w-64 shrink-0' : ''
                      } ${
                        isSel
                          ? 'border-2 border-primary'
                          : 'border border-outline hover:border-on-surface-variant'
                      }`}
                    >
                      <header
                        className={`px-3 py-2 border-b border-outline flex items-center justify-between ${
                          isSel ? 'bg-card-elevated' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {multiSelectMode && (
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleMultiId(shot.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="w-3.5 h-3.5 accent-primary"
                            />
                          )}
                          <span className="font-label text-[12px] font-semibold uppercase text-on-card">
                            SHOT {shot.shotNumber}
                          </span>
                          {shot.analyzed && (
                            <CheckCircle2
                              className="w-3.5 h-3.5 text-success"
                              aria-label="Analyzed"
                            />
                          )}
                        </div>
                        <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                          {shot.timestampDisplay}
                        </span>
                      </header>

                      <div className="w-full aspect-video bg-surface relative overflow-hidden">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={`Shot ${shot.shotNumber}: ${shot.title}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-on-surface-variant">
                            <Film className="w-6 h-6" />
                          </div>
                        )}
                      </div>

                      <div className="p-3 flex flex-col gap-1 flex-1">
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className={`font-label text-[10px] font-semibold uppercase tracking-[1.1px] ${
                              isSel ? 'text-on-surface' : 'text-on-surface-variant'
                            }`}
                          >
                            {shot.shotSize}
                          </span>
                          <span className="text-outline">·</span>
                          <span className="font-label text-[10px] font-semibold uppercase tracking-[1.1px] text-on-surface-variant">
                            {shot.cameraAngle}
                          </span>
                        </div>
                        <span className="font-label text-[10px] font-semibold uppercase tracking-[1.1px] text-on-surface-variant">
                          {shot.cameraMovement}
                        </span>
                        <p className="font-body text-[13px] text-on-card mt-1 line-clamp-2">
                          {shot.title}
                        </p>
                      </div>

                      <footer
                        className="px-3 py-1.5 border-t border-outline-subtle flex items-center justify-between text-on-surface-variant"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveShot(shot.id, -1)}
                            aria-label="Move shot earlier"
                            title="Move earlier"
                            className="p-1 hover:text-on-surface cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveShot(shot.id, 1)}
                            aria-label="Move shot later"
                            title="Move later"
                            className="p-1 hover:text-on-surface cursor-pointer"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSelectShot(shot)}
                            aria-label="Jump to shot"
                            title="Jump to timestamp"
                            className="p-1 hover:text-on-surface cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicateShot(shot)}
                            aria-label="Duplicate shot"
                            title="Duplicate shot"
                            className="p-1 hover:text-on-surface cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteShot(shot.id)}
                            aria-label="Delete shot"
                            title="Delete shot"
                            className="p-1 hover:text-error cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </footer>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT PANEL: SHOT ANALYSIS PANEL */}
        <aside
          className="lg:col-span-4 xl:col-span-3 bg-surface-secondary p-5 flex flex-col gap-4 overflow-y-auto"
          aria-label="Shot analysis panel"
        >
          <div className="flex items-center justify-between border-b border-outline pb-3">
            <div className="min-w-0">
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant block">
                SHOT ANALYSIS
              </span>
              <h2 className="font-headline text-[20px] leading-[26px] font-medium text-on-surface truncate">
                {draft ? `Shot ${draft.shotNumber} — ${draft.title}` : 'No Shot Selected'}
              </h2>
            </div>
            <span
              className={`font-label text-[10px] font-semibold uppercase tracking-[1.2px] px-2 py-0.5 rounded-xs border shrink-0 ${
                saveBadge === 'SAVED'
                  ? 'bg-success text-on-success border-success'
                  : saveBadge === 'ANALYZED'
                  ? 'bg-card text-success border-success/60'
                  : 'bg-surface text-on-surface-variant border-outline'
              }`}
            >
              {saveBadge}
            </span>
          </div>

          {!draft ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-10">
              <NotebookPen className="w-7 h-7 text-on-surface-variant" />
              <p className="font-body text-[13px] text-on-surface-variant">
                Select a shot from the timeline or capture a frame to begin cinematography analysis.
              </p>
            </div>
          ) : (
            <>
              {/* SHOT INFORMATION */}
              <div className="flex flex-col gap-3">
                <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                  SHOT INFORMATION
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                      SHOT NUMBER
                    </span>
                    <input
                      type="text"
                      value={draft.shotNumber}
                      onChange={(e) => updateDraftField('shotNumber', e.target.value)}
                      className="w-full bg-surface text-on-surface border border-outline rounded-sm px-3 py-1.5 font-mono text-[12px] focus:border-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                      TIMESTAMP
                    </span>
                    <input
                      type="text"
                      value={draft.timestampDisplay}
                      onChange={(e) => updateDraftField('timestampDisplay', e.target.value)}
                      className="w-full bg-surface text-on-surface border border-outline rounded-sm px-3 py-1.5 font-mono text-[12px] tabular-nums focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                    SHOT TITLE
                  </span>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => updateDraftField('title', e.target.value)}
                    className="w-full bg-surface text-on-surface border border-outline rounded-sm px-3 py-1.5 font-body text-[13px] focus:border-primary focus:outline-none"
                  />
                </label>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                      SCENE NAME
                    </span>
                    <button
                      type="button"
                      onClick={onOpenSceneManager}
                      className="font-label text-[10px] uppercase text-primary hover:underline cursor-pointer"
                    >
                      Manage Scenes
                    </button>
                  </div>
                  <select
                    value={draft.sceneId}
                    onChange={(e) => {
                      const sc = scenes.find((item) => item.id === e.target.value);
                      setDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              sceneId: e.target.value,
                              sceneName: sc?.name || prev.sceneName,
                            }
                          : prev
                      );
                      setSaveBadge('EDITING');
                    }}
                    className="w-full bg-surface text-on-surface border border-outline rounded-sm px-3 py-1.5 font-body text-[13px] focus:border-primary focus:outline-none"
                  >
                    {scenes.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.name}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                    DESCRIPTION
                  </span>
                  <textarea
                    rows={2}
                    value={draft.description}
                    onChange={(e) => updateDraftField('description', e.target.value)}
                    className="w-full bg-surface text-on-surface border border-outline rounded-sm px-3 py-1.5 font-body text-[13px] focus:border-primary focus:outline-none"
                  />
                </label>
              </div>

              {/* TECHNICAL DROPDOWNS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 pt-3 border-t border-outline">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                    SHOT SIZE
                  </span>
                  <select
                    value={draft.shotSize}
                    onChange={(e) => updateDraftField('shotSize', e.target.value as ShotSize)}
                    className="w-full bg-surface text-on-surface border border-outline rounded-sm px-3 py-1.5 font-body text-[13px] focus:border-primary focus:outline-none"
                  >
                    {SHOT_SIZES.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                    CAMERA ANGLE
                  </span>
                  <select
                    value={draft.cameraAngle}
                    onChange={(e) => updateDraftField('cameraAngle', e.target.value as CameraAngle)}
                    className="w-full bg-surface text-on-surface border border-outline rounded-sm px-3 py-1.5 font-body text-[13px] focus:border-primary focus:outline-none"
                  >
                    {CAMERA_ANGLES.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                    CAMERA MOVEMENT
                  </span>
                  <select
                    value={draft.cameraMovement}
                    onChange={(e) =>
                      updateDraftField('cameraMovement', e.target.value as CameraMovement)
                    }
                    className="w-full bg-surface text-on-surface border border-outline rounded-sm px-3 py-1.5 font-body text-[13px] focus:border-primary focus:outline-none"
                  >
                    {CAMERA_MOVEMENTS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                    COMPOSITION
                  </span>
                  <select
                    value={draft.composition}
                    onChange={(e) =>
                      updateDraftField('composition', e.target.value as CompositionType)
                    }
                    className="w-full bg-surface text-on-surface border border-outline rounded-sm px-3 py-1.5 font-body text-[13px] focus:border-primary focus:outline-none"
                  >
                    {COMPOSITION_TYPES.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                    LIGHTING
                  </span>
                  <select
                    value={draft.lighting}
                    onChange={(e) => updateDraftField('lighting', e.target.value as LightingType)}
                    className="w-full bg-surface text-on-surface border border-outline rounded-sm px-3 py-1.5 font-body text-[13px] focus:border-primary focus:outline-none"
                  >
                    {LIGHTING_TYPES.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                    FOCUS
                  </span>
                  <select
                    value={draft.focus}
                    onChange={(e) => updateDraftField('focus', e.target.value as FocusType)}
                    className="w-full bg-surface text-on-surface border border-outline rounded-sm px-3 py-1.5 font-body text-[13px] focus:border-primary focus:outline-none"
                  >
                    {FOCUS_TYPES.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* PERSONAL OBSERVATIONS */}
              <div className="flex flex-col gap-2 pt-3 border-t border-outline flex-1">
                <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                  PERSONAL OBSERVATIONS
                </span>
                <p className="font-body text-[12px] text-on-surface-variant">
                  Click a prompt to insert a study question, or write your own cinematography notes:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {OBSERVATION_PROMPTS.slice(0, 4).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => insertObservationPrompt(q)}
                      className="text-left px-2 py-1 rounded-xs bg-surface border border-outline hover:border-primary font-body text-[11px] text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                    >
                      + {q}
                    </button>
                  ))}
                </div>
                <textarea
                  ref={observationsRef}
                  rows={5}
                  value={draft.observations}
                  onChange={(e) => updateDraftField('observations', e.target.value)}
                  placeholder="Write your cinematography study notes..."
                  className="w-full bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
                />

                <label className="flex items-center gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.analyzed}
                    onChange={(e) => updateDraftField('analyzed', e.target.checked)}
                    className="w-4 h-4 accent-primary rounded-xs"
                  />
                  <span className="font-body text-[12px] text-on-surface">
                    Mark shot as analyzed
                  </span>
                </label>
              </div>

              <button
                type="button"
                onClick={handleSaveDraft}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover transition-colors uppercase tracking-wider cursor-pointer"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span className="font-label text-[12px] font-semibold">SAVE SHOT</span>
              </button>
            </>
          )}
        </aside>
      </main>

      {/* BOTTOM FILM STRIP */}
      <footer className="bg-surface-secondary border-t border-outline px-4 md:px-6 py-2 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
            FILM STRIP
          </span>
          <span className="font-mono text-[11px] text-on-surface tabular-nums">
            {formatTimecode(currentTime)} / {formatTimecode(duration)}
          </span>
        </div>

        <div className="flex-1 flex items-center gap-2 overflow-x-auto py-1 film-sprockets px-3 bg-surface border border-outline rounded-xs">
          {shots.map((shot) => {
            const thumb = frameUrls[shot.id] || shot.fallbackImageUrl;
            const isSel = shot.id === selectedShotId;
            return (
              <button
                key={shot.id}
                type="button"
                onClick={() => handleSelectShot(shot)}
                className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded-xs border shrink-0 transition-colors cursor-pointer ${
                  isSel
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-card border-outline hover:border-primary'
                }`}
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt={`Shot ${shot.shotNumber}`}
                    referrerPolicy="no-referrer"
                    className="w-8 h-5 object-cover rounded-xs"
                  />
                ) : (
                  <span className="w-8 h-5 bg-surface-secondary rounded-xs flex items-center justify-center">
                    <Film className="w-3 h-3" />
                  </span>
                )}
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isSel ? 'text-on-primary' : 'text-on-surface-variant'
                  }`}
                >
                  {shot.shotNumber}
                </span>
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
};
