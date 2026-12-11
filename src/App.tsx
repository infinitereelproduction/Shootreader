import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopNav } from './components/TopNav';
import { ProjectLibrary } from './components/ProjectLibrary';
import { ImportMovie } from './components/ImportMovie';
import { AnalysisStudio } from './components/AnalysisStudio';
import { ExportStudy } from './components/ExportStudy';
import { SettingsModal } from './components/SettingsModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { ProjectFormModal } from './components/ProjectFormModal';
import { SceneManagerModal } from './components/SceneManagerModal';
import {
  DEFAULT_SETTINGS,
  deleteProjectCascade,
  deleteSceneRecord,
  deleteShotRecord,
  getAllProjects,
  getAllShots,
  getFrame,
  getProjectFrames,
  getProjectScenes,
  getProjectShots,
  getSettings,
  saveFrame,
  saveProject,
  saveScene,
  saveSettings,
  saveShot,
  saveShotsBatch,
  seedDatabaseData,
} from './services/db';
import { SEED_PROJECTS, SEED_SCENES, SEED_SHOTS } from './data/seedProjects';
import {
  AppView,
  LinkedVideoMeta,
  StoredFrame,
  StudioSettings,
  StudyProject,
  StudyScene,
  StudyShot,
} from './types/study';
import { formatTimecode, padShotNumber } from './utils/timecode';

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [currentView, setCurrentView] = useState<AppView>('library');
  const [projects, setProjects] = useState<StudyProject[]>([]);
  const [allShots, setAllShots] = useState<StudyShot[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeScenes, setActiveScenes] = useState<StudyScene[]>([]);
  const [activeShots, setActiveShots] = useState<StudyShot[]>([]);
  const [settings, setSettings] = useState<StudioSettings>(DEFAULT_SETTINGS);

  // In-memory Blob URLs mapped by shotId (and coverFrameId)
  const [frameUrls, setFrameUrls] = useState<Record<string, string>>({});
  const frameUrlRegistryRef = useRef<string[]>([]);

  // Linked local video ObjectURL per session (not stored in IndexedDB)
  const [linkedVideos, setLinkedVideos] = useState<Record<string, LinkedVideoMeta>>({});
  const linkedVideoRegistryRef = useRef<string[]>([]);

  // Modals & transient UI states
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<StudyProject | null>(null);
  const [sceneManagerOpen, setSceneManagerOpen] = useState(false);
  const [reconnectTargetId, setReconnectTargetId] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState(false);

  const registerFrameUrls = useCallback((frames: StoredFrame[], shotsList: StudyShot[]) => {
    const map: Record<string, string> = {};
    const frameById = new Map(frames.map((f) => [f.id, f]));
    for (const s of shotsList) {
      if (s.frameId) {
        const frame = frameById.get(s.frameId);
        if (frame) {
          const url = URL.createObjectURL(frame.blob);
          frameUrlRegistryRef.current.push(url);
          map[s.id] = url;
          map[frame.id] = url;
        }
      }
    }
    return map;
  }, []);

  const loadLibraryData = useCallback(async () => {
    let loadedProjects = await getAllProjects();
    let loadedShots = await getAllShots();

    if (loadedProjects.length === 0) {
      await seedDatabaseData(SEED_PROJECTS, SEED_SCENES, SEED_SHOTS);
      loadedProjects = await getAllProjects();
      loadedShots = await getAllShots();
    }

    const coverFrameUrls: Record<string, string> = {};
    for (const p of loadedProjects) {
      if (p.coverFrameId) {
        const f = await getFrame(p.coverFrameId);
        if (f) {
          const u = URL.createObjectURL(f.blob);
          frameUrlRegistryRef.current.push(u);
          coverFrameUrls[p.coverFrameId] = u;
        }
      }
    }

    setProjects(loadedProjects);
    setAllShots(loadedShots);
    setFrameUrls((prev) => ({ ...prev, ...coverFrameUrls }));
    return loadedProjects;
  }, []);

  const loadProjectWorkspace = useCallback(
    async (projectId: string) => {
      const [scenes, shots, frames] = await Promise.all([
        getProjectScenes(projectId),
        getProjectShots(projectId),
        getProjectFrames(projectId),
      ]);
      const urlMap = registerFrameUrls(frames, shots);
      setActiveProjectId(projectId);
      setActiveScenes(scenes);
      setActiveShots(shots);
      setFrameUrls((prev) => ({ ...prev, ...urlMap }));
    },
    [registerFrameUrls]
  );

  // Initial bootstrap
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [loadedSettings, loadedProjects] = await Promise.all([
          getSettings(),
          loadLibraryData(),
        ]);
        if (!mounted) return;
        setSettings(loadedSettings);
        if (loadedProjects.length > 0) {
          await loadProjectWorkspace(loadedProjects[0].id);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
      frameUrlRegistryRef.current.forEach((u) => URL.revokeObjectURL(u));
      linkedVideoRegistryRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [loadLibraryData, loadProjectWorkspace]);

  // Global '?' and Escape shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingsOpen(false);
        setShortcutsOpen(false);
        setProjectFormOpen(false);
        setSceneManagerOpen(false);
        return;
      }

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  const activeLinkedVideo = activeProjectId ? linkedVideos[activeProjectId] ?? null : null;

  const handleOpenProject = async (projectId: string) => {
    await loadProjectWorkspace(projectId);
    setCurrentView('studio');
  };

  const handleSaveProjectManual = async () => {
    if (!activeProject) return;
    const updated: StudyProject = {
      ...activeProject,
      updatedAt: new Date().toISOString(),
    };
    await saveProject(updated);
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setSaveFeedback(true);
    setTimeout(() => setSaveFeedback(false), 1800);
  };

  const handleCreateStudyFromVideo = async (
    video: LinkedVideoMeta,
    details: {
      movieTitle: string;
      studyTitle: string;
      director: string;
      cinematographer: string;
      releaseYear: string;
      genre: string;
      description: string;
    }
  ) => {
    const now = new Date().toISOString();
    const projectId = makeId('proj');
    const defaultSceneId = makeId('scene');

    const newProject: StudyProject = {
      id: projectId,
      movieTitle: details.movieTitle,
      studyTitle: details.studyTitle,
      director: details.director,
      cinematographer: details.cinematographer,
      releaseYear: details.releaseYear,
      genre: details.genre,
      description: details.description,
      studyDate: now.slice(0, 10),
      createdAt: now,
      updatedAt: now,
      durationSeconds: Math.round(video.duration),
      studyDurationSeconds: 0,
      videoFileName: video.fileName,
      videoFileSize: video.fileSize,
      videoWidth: video.width,
      videoHeight: video.height,
    };

    const defaultScene: StudyScene = {
      id: defaultSceneId,
      projectId,
      name: 'Opening Sequence',
      description: 'Initial sequence imported for frame study.',
      notes: '',
      order: 1,
      createdAt: now,
    };

    await saveProject(newProject);
    await saveScene(defaultScene);

    linkedVideoRegistryRef.current.push(video.objectUrl);
    setLinkedVideos((prev) => ({ ...prev, [projectId]: video }));
    setProjects((prev) => [newProject, ...prev]);
    setActiveProjectId(projectId);
    setActiveScenes([defaultScene]);
    setActiveShots([]);
    setCurrentView('studio');
  };

  const handleReconnectVideoToProject = async (
    projectId: string,
    video: LinkedVideoMeta
  ) => {
    linkedVideoRegistryRef.current.push(video.objectUrl);
    setLinkedVideos((prev) => ({ ...prev, [projectId]: video }));

    const target = projects.find((p) => p.id === projectId);
    if (target) {
      const updated: StudyProject = {
        ...target,
        durationSeconds: Math.round(video.duration),
        videoFileName: video.fileName,
        videoFileSize: video.fileSize,
        videoWidth: video.width,
        videoHeight: video.height,
        updatedAt: new Date().toISOString(),
      };
      await saveProject(updated);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    }

    await loadProjectWorkspace(projectId);
    setReconnectTargetId(null);
    setCurrentView('studio');
  };

  const handleCaptureFrame = async (
    blob: Blob,
    mimeType: string,
    width: number,
    height: number,
    timestampSeconds: number
  ): Promise<StudyShot | null> => {
    if (!activeProject) return null;

    const now = new Date().toISOString();
    const shotId = makeId('shot');
    const frameId = makeId('frame');
    const defaultScene = activeScenes[0];
    const nextNum = padShotNumber(activeShots.length + 1);
    const roundedSec = Math.max(0, Math.round(timestampSeconds));

    const frame: StoredFrame = {
      id: frameId,
      projectId: activeProject.id,
      shotId,
      blob,
      mimeType,
      width,
      height,
      createdAt: now,
    };

    const newShot: StudyShot = {
      id: shotId,
      projectId: activeProject.id,
      sceneId: defaultScene?.id || 'unassigned',
      sceneName: defaultScene?.name || 'Opening Sequence',
      shotNumber: nextNum,
      title: `Captured Frame ${nextNum}`,
      timestampSeconds: roundedSec,
      timestampDisplay: formatTimecode(roundedSec),
      description: '',
      shotSize: 'Wide Shot',
      cameraAngle: 'Eye Level',
      cameraMovement: 'Static',
      composition: 'Rule of Thirds',
      lighting: 'Natural Lighting',
      focus: 'Deep Focus',
      observations: '',
      analyzed: false,
      frameId,
      order: activeShots.length + 1,
      createdAt: now,
      updatedAt: now,
    };

    await saveFrame(frame);
    await saveShot(newShot);

    const frameObjUrl = URL.createObjectURL(blob);
    frameUrlRegistryRef.current.push(frameObjUrl);
    setFrameUrls((prev) => ({
      ...prev,
      [shotId]: frameObjUrl,
      [frameId]: frameObjUrl,
    }));

    const updatedProject: StudyProject = {
      ...activeProject,
      updatedAt: now,
      coverFrameId: activeProject.coverFrameId || frameId,
      studyDurationSeconds: (activeProject.studyDurationSeconds || 0) + 30,
    };
    await saveProject(updatedProject);

    const nextShots = [...activeShots, newShot].sort(
      (a, b) => a.timestampSeconds - b.timestampSeconds || a.order - b.order
    );
    setActiveShots(nextShots);
    setAllShots((prev) => [...prev, newShot]);
    setProjects((prev) => prev.map((p) => (p.id === updatedProject.id ? updatedProject : p)));

    return newShot;
  };

  const handleAddNoteShot = async (timestampSeconds: number): Promise<StudyShot | null> => {
    if (!activeProject) return null;
    const now = new Date().toISOString();
    const shotId = makeId('shot');
    const defaultScene = activeScenes[0];
    const nextNum = padShotNumber(activeShots.length + 1);
    const roundedSec = Math.max(0, Math.round(timestampSeconds));

    const newShot: StudyShot = {
      id: shotId,
      projectId: activeProject.id,
      sceneId: defaultScene?.id || 'unassigned',
      sceneName: defaultScene?.name || 'Opening Sequence',
      shotNumber: nextNum,
      title: `Study Note ${nextNum}`,
      timestampSeconds: roundedSec,
      timestampDisplay: formatTimecode(roundedSec),
      description: '',
      shotSize: 'Medium Shot',
      cameraAngle: 'Eye Level',
      cameraMovement: 'Static',
      composition: 'Rule of Thirds',
      lighting: 'Natural Lighting',
      focus: 'Shallow Focus',
      observations: '',
      analyzed: false,
      order: activeShots.length + 1,
      createdAt: now,
      updatedAt: now,
    };

    await saveShot(newShot);
    const nextShots = [...activeShots, newShot].sort(
      (a, b) => a.timestampSeconds - b.timestampSeconds || a.order - b.order
    );
    setActiveShots(nextShots);
    setAllShots((prev) => [...prev, newShot]);
    return newShot;
  };

  const handleSaveShot = async (shot: StudyShot) => {
    await saveShot(shot);
    setActiveShots((prev) =>
      prev
        .map((s) => (s.id === shot.id ? shot : s))
        .sort((a, b) => a.timestampSeconds - b.timestampSeconds || a.order - b.order)
    );
    setAllShots((prev) => prev.map((s) => (s.id === shot.id ? shot : s)));

    if (activeProject) {
      const updatedProj: StudyProject = {
        ...activeProject,
        updatedAt: new Date().toISOString(),
      };
      await saveProject(updatedProj);
      setProjects((prev) => prev.map((p) => (p.id === updatedProj.id ? updatedProj : p)));
    }
  };

  const handleDeleteShot = async (shotId: string) => {
    const target = activeShots.find((s) => s.id === shotId);
    await deleteShotRecord(shotId, target?.frameId);
    setActiveShots((prev) => prev.filter((s) => s.id !== shotId));
    setAllShots((prev) => prev.filter((s) => s.id !== shotId));
  };

  const handleDuplicateShot = async (shot: StudyShot) => {
    const now = new Date().toISOString();
    const copyId = makeId('shot');
    const nextNum = padShotNumber(activeShots.length + 1);
    const duplicated: StudyShot = {
      ...shot,
      id: copyId,
      shotNumber: nextNum,
      title: `${shot.title} (Copy)`,
      order: activeShots.length + 1,
      createdAt: now,
      updatedAt: now,
    };
    await saveShot(duplicated);
    if (frameUrls[shot.id]) {
      setFrameUrls((prev) => ({ ...prev, [copyId]: frameUrls[shot.id] }));
    }
    setActiveShots((prev) =>
      [...prev, duplicated].sort(
        (a, b) => a.timestampSeconds - b.timestampSeconds || a.order - b.order
      )
    );
    setAllShots((prev) => [...prev, duplicated]);
  };

  const handleReorderShots = async (reordered: StudyShot[]) => {
    await saveShotsBatch(reordered);
    setActiveShots(reordered);
    const map = new Map(reordered.map((s) => [s.id, s]));
    setAllShots((prev) => prev.map((s) => map.get(s.id) ?? s));
  };

  const handleBatchMoveScene = async (shotIds: string[], sceneId: string) => {
    const targetScene = activeScenes.find((sc) => sc.id === sceneId);
    if (!targetScene) return;
    const idSet = new Set(shotIds);
    const updated = activeShots
      .filter((s) => idSet.has(s.id))
      .map((s) => ({
        ...s,
        sceneId: targetScene.id,
        sceneName: targetScene.name,
        updatedAt: new Date().toISOString(),
      }));
    await saveShotsBatch(updated);
    const map = new Map(updated.map((s) => [s.id, s]));
    setActiveShots((prev) => prev.map((s) => map.get(s.id) ?? s));
    setAllShots((prev) => prev.map((s) => map.get(s.id) ?? s));
  };

  const handleBatchMarkAnalyzed = async (shotIds: string[], analyzed: boolean) => {
    const idSet = new Set(shotIds);
    const updated = activeShots
      .filter((s) => idSet.has(s.id))
      .map((s) => ({
        ...s,
        analyzed,
        updatedAt: new Date().toISOString(),
      }));
    await saveShotsBatch(updated);
    const map = new Map(updated.map((s) => [s.id, s]));
    setActiveShots((prev) => prev.map((s) => map.get(s.id) ?? s));
    setAllShots((prev) => prev.map((s) => map.get(s.id) ?? s));
  };

  const handleBatchDeleteShots = async (shotIds: string[]) => {
    for (const id of shotIds) {
      const s = activeShots.find((item) => item.id === id);
      await deleteShotRecord(id, s?.frameId);
    }
    const idSet = new Set(shotIds);
    setActiveShots((prev) => prev.filter((s) => !idSet.has(s.id)));
    setAllShots((prev) => prev.filter((s) => !idSet.has(s.id)));
  };

  // Scene CRUD
  const handleAddScene = async (name: string, description: string, notes: string) => {
    if (!activeProject) return;
    const scene: StudyScene = {
      id: makeId('scene'),
      projectId: activeProject.id,
      name,
      description,
      notes,
      order: activeScenes.length + 1,
      createdAt: new Date().toISOString(),
    };
    await saveScene(scene);
    setActiveScenes((prev) => [...prev, scene]);
  };

  const handleUpdateScene = async (scene: StudyScene) => {
    await saveScene(scene);
    setActiveScenes((prev) => prev.map((sc) => (sc.id === scene.id ? scene : sc)));
    // Update sceneName on shots belonging to this scene
    const impacted = activeShots
      .filter((s) => s.sceneId === scene.id)
      .map((s) => ({ ...s, sceneName: scene.name }));
    if (impacted.length > 0) {
      await saveShotsBatch(impacted);
      const map = new Map(impacted.map((s) => [s.id, s]));
      setActiveShots((prev) => prev.map((s) => map.get(s.id) ?? s));
      setAllShots((prev) => prev.map((s) => map.get(s.id) ?? s));
    }
  };

  const handleDeleteScene = async (sceneId: string) => {
    const remaining = activeScenes.filter((sc) => sc.id !== sceneId);
    const fallbackScene = remaining[0];
    await deleteSceneRecord(sceneId);
    setActiveScenes(remaining);

    if (fallbackScene) {
      const reassigned = activeShots
        .filter((s) => s.sceneId === sceneId)
        .map((s) => ({
          ...s,
          sceneId: fallbackScene.id,
          sceneName: fallbackScene.name,
        }));
      if (reassigned.length > 0) {
        await saveShotsBatch(reassigned);
        const map = new Map(reassigned.map((s) => [s.id, s]));
        setActiveShots((prev) => prev.map((s) => map.get(s.id) ?? s));
        setAllShots((prev) => prev.map((s) => map.get(s.id) ?? s));
      }
    }
  };

  // Project CRUD
  const handleSaveProjectForm = async (data: {
    movieTitle: string;
    studyTitle: string;
    director: string;
    cinematographer: string;
    releaseYear: string;
    genre: string;
    description: string;
    studyDate: string;
  }) => {
    const now = new Date().toISOString();
    if (editingProject) {
      const updated: StudyProject = {
        ...editingProject,
        ...data,
        updatedAt: now,
      };
      await saveProject(updated);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } else {
      const projectId = makeId('proj');
      const sceneId = makeId('scene');
      const created: StudyProject = {
        id: projectId,
        ...data,
        createdAt: now,
        updatedAt: now,
        durationSeconds: 0,
        studyDurationSeconds: 0,
      };
      const defaultScene: StudyScene = {
        id: sceneId,
        projectId,
        name: 'Opening Sequence',
        description: '',
        notes: '',
        order: 1,
        createdAt: now,
      };
      await saveProject(created);
      await saveScene(defaultScene);
      setProjects((prev) => [created, ...prev]);
      setActiveProjectId(projectId);
      setActiveScenes([defaultScene]);
      setActiveShots([]);
      setCurrentView('studio');
    }
    setProjectFormOpen(false);
    setEditingProject(null);
  };

  const handleDeleteProject = async (projectId: string) => {
    await deleteProjectCascade(projectId);
    const remaining = projects.filter((p) => p.id !== projectId);
    setProjects(remaining);
    setAllShots((prev) => prev.filter((s) => s.projectId !== projectId));
    if (activeProjectId === projectId) {
      if (remaining.length > 0) {
        await loadProjectWorkspace(remaining[0].id);
      } else {
        setActiveProjectId(null);
        setActiveScenes([]);
        setActiveShots([]);
      }
    }
  };

  const handleImportProjectJson = async (file: File) => {
    const text = await file.text();
    const parsed = JSON.parse(text) as {
      project?: StudyProject;
      scenes?: StudyScene[];
      shots?: StudyShot[];
    };
    if (!parsed.project || !parsed.project.movieTitle) {
      throw new Error('Selected JSON file is not a valid FRAME STUDY project archive.');
    }

    const now = new Date().toISOString();
    const newProjId = makeId('proj');
    const sceneIdMap = new Map<string, string>();

    const importedProject: StudyProject = {
      ...parsed.project,
      id: newProjId,
      createdAt: parsed.project.createdAt || now,
      updatedAt: now,
    };

    const importedScenes: StudyScene[] = (parsed.scenes || []).map((sc, i) => {
      const mappedId = makeId('scene');
      sceneIdMap.set(sc.id, mappedId);
      return {
        ...sc,
        id: mappedId,
        projectId: newProjId,
        order: sc.order || i + 1,
      };
    });

    if (importedScenes.length === 0) {
      const defaultSc: StudyScene = {
        id: makeId('scene'),
        projectId: newProjId,
        name: 'Imported Sequence',
        description: '',
        notes: '',
        order: 1,
        createdAt: now,
      };
      importedScenes.push(defaultSc);
    }

    const importedShots: StudyShot[] = (parsed.shots || []).map((sh, i) => ({
      ...sh,
      id: makeId('shot'),
      projectId: newProjId,
      sceneId: sceneIdMap.get(sh.sceneId) || importedScenes[0].id,
      frameId: undefined,
      order: sh.order || i + 1,
    }));

    await saveProject(importedProject);
    for (const sc of importedScenes) await saveScene(sc);
    await saveShotsBatch(importedShots);

    setProjects((prev) => [importedProject, ...prev]);
    setAllShots((prev) => [...prev, ...importedShots]);
    await loadProjectWorkspace(newProjId);
    setCurrentView('studio');
  };

  const handleSaveSettings = async (next: StudioSettings) => {
    await saveSettings(next);
    setSettings(next);
  };

  const handleRestoreDemoStudies = async () => {
    await seedDatabaseData(SEED_PROJECTS, SEED_SCENES, SEED_SHOTS);
    const loaded = await loadLibraryData();
    if (loaded.length > 0 && !activeProjectId) {
      await loadProjectWorkspace(loaded[0].id);
    } else if (activeProjectId) {
      await loadProjectWorkspace(activeProjectId);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-sm bg-primary animate-pulse" />
          <span className="font-label text-[11px] uppercase tracking-[1.2px] text-on-surface-variant">
            INITIALIZING FRAME STUDY WORKSPACE
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface font-body flex flex-col">
      <TopNav
        currentView={currentView}
        activeProject={activeProject}
        projectCount={projects.length}
        hasLinkedVideo={Boolean(activeLinkedVideo)}
        saveFeedback={saveFeedback}
        onNavigate={(view) => {
          if ((view === 'studio' || view === 'export') && !activeProject) {
            setCurrentView('import');
            return;
          }
          setCurrentView(view);
        }}
        onOpenMovieClick={() => {
          setReconnectTargetId(currentView === 'studio' && activeProject ? activeProject.id : null);
          setCurrentView('import');
        }}
        onSaveProjectClick={handleSaveProjectManual}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {currentView === 'library' && (
        <ProjectLibrary
          projects={projects}
          allShots={allShots}
          activeProjectId={activeProjectId}
          frameThumbnails={frameUrls}
          onOpenProject={handleOpenProject}
          onNewStudy={() => {
            setReconnectTargetId(null);
            setCurrentView('import');
          }}
          onCreateProjectDirect={() => {
            setEditingProject(null);
            setProjectFormOpen(true);
          }}
          onEditProject={(proj) => {
            setEditingProject(proj);
            setProjectFormOpen(true);
          }}
          onExportProject={async (projId) => {
            await loadProjectWorkspace(projId);
            setCurrentView('export');
          }}
          onDeleteProject={handleDeleteProject}
          onImportProjectJson={handleImportProjectJson}
        />
      )}

      {currentView === 'import' && (
        <ImportMovie
          projects={projects}
          preselectedReconnectProjectId={reconnectTargetId}
          onCreateStudyFromVideo={handleCreateStudyFromVideo}
          onReconnectVideoToProject={handleReconnectVideoToProject}
          onCancel={() => {
            setReconnectTargetId(null);
            setCurrentView(activeProject ? 'studio' : 'library');
          }}
        />
      )}

      {currentView === 'studio' && activeProject && (
        <AnalysisStudio
          project={activeProject}
          scenes={activeScenes}
          shots={activeShots}
          frameUrls={frameUrls}
          linkedVideo={activeLinkedVideo}
          settings={settings}
          onCaptureFrame={handleCaptureFrame}
          onAddNoteShot={handleAddNoteShot}
          onSaveShot={handleSaveShot}
          onDeleteShot={handleDeleteShot}
          onDuplicateShot={handleDuplicateShot}
          onReorderShots={handleReorderShots}
          onBatchMoveScene={handleBatchMoveScene}
          onBatchMarkAnalyzed={handleBatchMarkAnalyzed}
          onBatchDeleteShots={handleBatchDeleteShots}
          onOpenSceneManager={() => setSceneManagerOpen(true)}
          onReconnectMovie={() => {
            setReconnectTargetId(activeProject.id);
            setCurrentView('import');
          }}
        />
      )}

      {currentView === 'export' && activeProject && (
        <ExportStudy
          project={activeProject}
          scenes={activeScenes}
          shots={activeShots}
          frameUrls={frameUrls}
          onBackToStudio={() => setCurrentView('studio')}
        />
      )}

      {/* Modals */}
      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
        onRestoreDemoStudies={handleRestoreDemoStudies}
      />

      <ShortcutsModal
        isOpen={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      <ProjectFormModal
        isOpen={projectFormOpen}
        project={editingProject}
        onClose={() => {
          setProjectFormOpen(false);
          setEditingProject(null);
        }}
        onSave={handleSaveProjectForm}
      />

      <SceneManagerModal
        isOpen={sceneManagerOpen}
        scenes={activeScenes}
        shots={activeShots}
        onClose={() => setSceneManagerOpen(false)}
        onAddScene={handleAddScene}
        onUpdateScene={handleUpdateScene}
        onDeleteScene={handleDeleteScene}
      />
    </div>
  );
}
