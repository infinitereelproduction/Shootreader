export type AppView = 'library' | 'import' | 'studio' | 'export';

export type ShotSize =
  | 'Extreme Wide Shot'
  | 'Wide Shot'
  | 'Full Shot'
  | 'Medium Wide Shot'
  | 'Medium Shot'
  | 'Medium Close-Up'
  | 'Close-Up'
  | 'Extreme Close-Up'
  | 'Insert Shot';

export type CameraAngle =
  | 'Eye Level'
  | 'Low Angle'
  | 'High Angle'
  | 'Dutch Angle'
  | "Bird's Eye View"
  | "Worm's Eye View"
  | 'Over-the-Shoulder'
  | 'POV';

export type CameraMovement =
  | 'Static'
  | 'Pan'
  | 'Tilt'
  | 'Dolly In'
  | 'Dolly Out'
  | 'Tracking'
  | 'Crane'
  | 'Handheld'
  | 'Steadicam'
  | 'Zoom In'
  | 'Zoom Out'
  | 'Whip Pan';

export type CompositionType =
  | 'Rule of Thirds'
  | 'Symmetry'
  | 'Leading Lines'
  | 'Negative Space'
  | 'Foreground Framing'
  | 'Deep Focus'
  | 'Shallow Focus'
  | 'Layered Composition';

export type LightingType =
  | 'Natural Lighting'
  | 'Hard Lighting'
  | 'Soft Lighting'
  | 'Backlighting'
  | 'Silhouette'
  | 'Practical Lighting'
  | 'High Contrast';

export type FocusType =
  | 'Deep Focus'
  | 'Shallow Focus'
  | 'Rack Focus'
  | 'Pull Focus'
  | 'Selective Focus';

export const SHOT_SIZES: ShotSize[] = [
  'Extreme Wide Shot',
  'Wide Shot',
  'Full Shot',
  'Medium Wide Shot',
  'Medium Shot',
  'Medium Close-Up',
  'Close-Up',
  'Extreme Close-Up',
  'Insert Shot',
];

export const CAMERA_ANGLES: CameraAngle[] = [
  'Eye Level',
  'Low Angle',
  'High Angle',
  'Dutch Angle',
  "Bird's Eye View",
  "Worm's Eye View",
  'Over-the-Shoulder',
  'POV',
];

export const CAMERA_MOVEMENTS: CameraMovement[] = [
  'Static',
  'Pan',
  'Tilt',
  'Dolly In',
  'Dolly Out',
  'Tracking',
  'Crane',
  'Handheld',
  'Steadicam',
  'Zoom In',
  'Zoom Out',
  'Whip Pan',
];

export const COMPOSITION_TYPES: CompositionType[] = [
  'Rule of Thirds',
  'Symmetry',
  'Leading Lines',
  'Negative Space',
  'Foreground Framing',
  'Deep Focus',
  'Shallow Focus',
  'Layered Composition',
];

export const LIGHTING_TYPES: LightingType[] = [
  'Natural Lighting',
  'Hard Lighting',
  'Soft Lighting',
  'Backlighting',
  'Silhouette',
  'Practical Lighting',
  'High Contrast',
];

export const FOCUS_TYPES: FocusType[] = [
  'Deep Focus',
  'Shallow Focus',
  'Rack Focus',
  'Pull Focus',
  'Selective Focus',
];

export const OBSERVATION_PROMPTS = [
  'What makes this shot effective?',
  'What is the director communicating?',
  'How is the character positioned?',
  'How does camera movement affect the emotion?',
  'How is lighting contributing to the scene?',
  'What can I learn from this shot?',
  'How would I recreate this shot?',
];

export interface StudyProject {
  id: string;
  movieTitle: string;
  studyTitle: string;
  director: string;
  cinematographer: string;
  releaseYear: string;
  genre: string;
  description: string;
  studyDate: string;
  createdAt: string;
  updatedAt: string;
  durationSeconds: number;
  studyDurationSeconds: number;
  videoFileName?: string;
  videoFileSize?: number;
  videoWidth?: number;
  videoHeight?: number;
  coverImageUrl?: string;
  coverFrameId?: string;
  isActiveBadge?: string;
}

export interface StudyScene {
  id: string;
  projectId: string;
  name: string;
  description: string;
  notes: string;
  order: number;
  createdAt: string;
}

export interface StudyShot {
  id: string;
  projectId: string;
  sceneId: string;
  sceneName: string;
  shotNumber: string;
  title: string;
  timestampSeconds: number;
  timestampDisplay: string;
  description: string;
  shotSize: ShotSize;
  cameraAngle: CameraAngle;
  cameraMovement: CameraMovement;
  composition: CompositionType;
  lighting: LightingType;
  focus: FocusType;
  observations: string;
  analyzed: boolean;
  frameId?: string;
  fallbackImageUrl?: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoredFrame {
  id: string;
  projectId: string;
  shotId: string;
  blob: Blob;
  mimeType: string;
  width: number;
  height: number;
  createdAt: string;
}

export interface StudioSettings {
  fps: number;
  captureFormat: 'image/png' | 'image/jpeg';
  jpegQuality: number;
  defaultPlaybackSpeed: number;
  autoPauseOnCapture: boolean;
}

export interface LinkedVideoMeta {
  objectUrl: string;
  fileName: string;
  fileSize: number;
  duration: number;
  width: number;
  height: number;
  mimeType: string;
}
