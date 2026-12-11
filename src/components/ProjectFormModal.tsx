import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { StudyProject } from '../types/study';

interface ProjectFormModalProps {
  isOpen: boolean;
  project: StudyProject | null;
  onClose: () => void;
  onSave: (data: {
    movieTitle: string;
    studyTitle: string;
    director: string;
    cinematographer: string;
    releaseYear: string;
    genre: string;
    description: string;
    studyDate: string;
  }) => void;
}

export const ProjectFormModal: React.FC<ProjectFormModalProps> = ({
  isOpen,
  project,
  onClose,
  onSave,
}) => {
  const [movieTitle, setMovieTitle] = useState('');
  const [studyTitle, setStudyTitle] = useState('');
  const [director, setDirector] = useState('');
  const [cinematographer, setCinematographer] = useState('');
  const [releaseYear, setReleaseYear] = useState('');
  const [genre, setGenre] = useState('');
  const [description, setDescription] = useState('');
  const [studyDate, setStudyDate] = useState('');

  useEffect(() => {
    if (project) {
      setMovieTitle(project.movieTitle);
      setStudyTitle(project.studyTitle);
      setDirector(project.director);
      setCinematographer(project.cinematographer);
      setReleaseYear(project.releaseYear);
      setGenre(project.genre);
      setDescription(project.description);
      setStudyDate(project.studyDate);
    } else {
      setMovieTitle('');
      setStudyTitle('');
      setDirector('');
      setCinematographer('');
      setReleaseYear(String(new Date().getFullYear()));
      setGenre('');
      setDescription('');
      setStudyDate(new Date().toISOString().slice(0, 10));
    }
  }, [project, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!movieTitle.trim()) return;
    onSave({
      movieTitle: movieTitle.trim(),
      studyTitle: studyTitle.trim() || 'Cinematography Breakdown',
      director: director.trim(),
      cinematographer: cinematographer.trim(),
      releaseYear: releaseYear.trim(),
      genre: genre.trim(),
      description: description.trim(),
      studyDate: studyDate || new Date().toISOString().slice(0, 10),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
    >
      <div className="w-full max-w-xl bg-surface-secondary border border-outline rounded flex flex-col max-h-[90vh] overflow-y-auto">
        <header className="px-6 py-4 border-b border-outline flex items-center justify-between">
          <div>
            <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant block">
              {project ? 'EDIT STUDY METADATA' : 'CREATE NEW STUDY'}
            </span>
            <h2 id="project-modal-title" className="font-headline text-[22px] font-medium text-on-surface">
              {project ? `${project.movieTitle} — ${project.studyTitle}` : 'New Cinematography Study'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-sm bg-surface border border-outline flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                MOVIE TITLE *
              </span>
              <input
                type="text"
                required
                value={movieTitle}
                onChange={(e) => setMovieTitle(e.target.value)}
                placeholder="e.g. Sicario"
                className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                STUDY TITLE
              </span>
              <input
                type="text"
                value={studyTitle}
                onChange={(e) => setStudyTitle(e.target.value)}
                placeholder="e.g. Border Convoy Sequence"
                className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                DIRECTOR
              </span>
              <input
                type="text"
                value={director}
                onChange={(e) => setDirector(e.target.value)}
                placeholder="e.g. Denis Villeneuve"
                className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                CINEMATOGRAPHER
              </span>
              <input
                type="text"
                value={cinematographer}
                onChange={(e) => setCinematographer(e.target.value)}
                placeholder="e.g. Roger Deakins"
                className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                RELEASE YEAR
              </span>
              <input
                type="text"
                value={releaseYear}
                onChange={(e) => setReleaseYear(e.target.value)}
                placeholder="2015"
                className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-mono text-[12px] focus:border-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                GENRE
              </span>
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="Crime Thriller"
                className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
                STUDY DATE
              </span>
              <input
                type="date"
                value={studyDate}
                onChange={(e) => setStudyDate(e.target.value)}
                className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-mono text-[12px] focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[10px] font-semibold uppercase tracking-[1.2px] text-on-surface-variant">
              PROJECT DESCRIPTION
            </span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What visual themes, lens choices, or blocking techniques are you studying?"
              className="bg-surface text-on-surface border border-outline rounded-sm px-3 py-2 font-body text-[13px] focus:border-primary focus:outline-none"
            />
          </label>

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
              {project ? 'Save Changes' : 'Create Study'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
};
