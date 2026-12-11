import React, { useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { StudyScene, StudyShot } from '../types/study';

interface SceneManagerModalProps {
  isOpen: boolean;
  scenes: StudyScene[];
  shots: StudyShot[];
  onClose: () => void;
  onAddScene: (name: string, description: string, notes: string) => void;
  onUpdateScene: (scene: StudyScene) => void;
  onDeleteScene: (sceneId: string) => void;
}

export const SceneManagerModal: React.FC<SceneManagerModalProps> = ({
  isOpen,
  scenes,
  shots,
  onClose,
  onAddScene,
  onUpdateScene,
  onDeleteScene,
}) => {
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<StudyScene | null>(null);

  if (!isOpen) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddScene(newName.trim(), newDesc.trim(), newNotes.trim());
    setNewName('');
    setNewDesc('');
    setNewNotes('');
  };

  const startEdit = (scene: StudyScene) => {
    setEditingId(scene.id);
    setEditDraft({ ...scene });
  };

  const commitEdit = () => {
    if (editDraft && editDraft.name.trim()) {
      onUpdateScene({ ...editDraft, name: editDraft.name.trim() });
    }
    setEditingId(null);
    setEditDraft(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scene-modal-title"
    >
      <div className="w-full max-w-2xl bg-surface-secondary border border-outline rounded flex flex-col max-h-[88vh]">
        <header className="px-6 py-4 border-b border-outline flex items-center justify-between shrink-0">
          <div>
            <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant block">
              SEQUENCE ORGANIZATION
            </span>
            <h2 id="scene-modal-title" className="font-headline text-[22px] font-medium text-on-surface">
              Manage Study Scenes
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scene manager"
            className="w-8 h-8 rounded-sm bg-surface border border-outline flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-6 flex flex-col gap-6 overflow-y-auto">
          {/* Add New Scene */}
          <form onSubmit={handleCreate} className="bg-surface border border-outline rounded-sm p-4 flex flex-col gap-3">
            <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
              ADD NEW SCENE
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Scene name (e.g. Warehouse Ambush)"
                className="bg-surface-secondary text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
              />
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Brief scene description"
                className="bg-surface-secondary text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Scene cinematography notes (lighting, palette, blocking)"
                className="flex-1 bg-surface-secondary text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover font-label text-[11px] font-semibold uppercase tracking-wider shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Scene</span>
              </button>
            </div>
          </form>

          {/* Existing Scenes List */}
          <div className="flex flex-col gap-3">
            <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
              PROJECT SCENES ({scenes.length})
            </span>

            {scenes.length === 0 ? (
              <p className="font-body text-[13px] text-on-surface-variant py-4 border border-dashed border-outline rounded-sm text-center">
                No scenes created yet. Add a scene above to group shots.
              </p>
            ) : (
              scenes.map((scene) => {
                const count = shots.filter((s) => s.sceneId === scene.id).length;
                const isEditing = editingId === scene.id && editDraft;

                return (
                  <div
                    key={scene.id}
                    className="bg-card border border-outline rounded-sm p-4 flex flex-col gap-2"
                  >
                    {isEditing ? (
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editDraft.name}
                            onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                            className="flex-1 bg-surface text-on-surface border border-outline rounded-sm px-3 py-1.5 font-body text-[13px] focus:border-primary focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={commitEdit}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm bg-success text-on-success font-label text-[10px] font-semibold uppercase cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Save</span>
                          </button>
                        </div>
                        <input
                          type="text"
                          value={editDraft.description}
                          onChange={(e) => setEditDraft({ ...editDraft, description: e.target.value })}
                          placeholder="Scene description"
                          className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-1.5 font-body text-[12px] focus:border-primary focus:outline-none"
                        />
                        <textarea
                          rows={2}
                          value={editDraft.notes}
                          onChange={(e) => setEditDraft({ ...editDraft, notes: e.target.value })}
                          placeholder="Scene notes"
                          className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-1.5 font-body text-[12px] focus:border-primary focus:outline-none"
                        />
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-3">
                            <h3 className="font-title text-[15px] font-semibold text-on-card">
                              {scene.name}
                            </h3>
                            <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                              {count} {count === 1 ? 'shot' : 'shots'}
                            </span>
                          </div>
                          {scene.description && (
                            <p className="font-body text-[12px] text-on-surface-variant">
                              {scene.description}
                            </p>
                          )}
                          {scene.notes && (
                            <p className="font-body text-[12px] text-on-surface/80 mt-0.5">
                              Notes: {scene.notes}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEdit(scene)}
                            className="px-2.5 py-1 rounded-sm bg-surface-secondary border border-outline text-on-surface-variant hover:text-on-surface font-label text-[10px] uppercase cursor-pointer"
                          >
                            Rename / Edit
                          </button>
                          {scenes.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onDeleteScene(scene.id)}
                              aria-label={`Delete ${scene.name}`}
                              className="p-1.5 rounded-sm bg-surface-secondary border border-outline text-on-surface-variant hover:text-error cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
