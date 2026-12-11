import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import { StudyProject, StudyScene, StudyShot } from '../types/study';
import { formatFilenameTimecode, formatTimecode } from '../utils/timecode';
import { getProjectFrames } from './db';

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Project';
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image blob'));
    reader.readAsDataURL(blob);
  });
}

async function urlToDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await blobToDataUrl(blob);
  } catch {
    return null;
  }
}

export function buildCsvContent(shots: StudyShot[]): string {
  const headers = [
    'Shot Number',
    'Timestamp',
    'Scene',
    'Shot Title',
    'Shot Size',
    'Camera Angle',
    'Camera Movement',
    'Composition',
    'Lighting',
    'Focus',
    'Analyzed',
    'Description',
    'Personal Observations',
  ];

  const escapeCell = (val: string) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = shots.map((s) =>
    [
      s.shotNumber,
      s.timestampDisplay,
      s.sceneName,
      s.title,
      s.shotSize,
      s.cameraAngle,
      s.cameraMovement,
      s.composition,
      s.lighting,
      s.focus,
      s.analyzed ? 'Yes' : 'No',
      s.description,
      s.observations,
    ]
      .map(escapeCell)
      .join(',')
  );

  return [headers.map(escapeCell).join(','), ...rows].join('\n');
}

export function exportProjectCsv(project: StudyProject, shots: StudyShot[]): void {
  const csv = buildCsvContent(shots);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const slug = sanitizeFileName(project.movieTitle);
  triggerDownload(blob, `${slug}_shot-list.csv`);
}

export function exportProjectJson(
  project: StudyProject,
  scenes: StudyScene[],
  shots: StudyShot[]
): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    application: 'FRAME STUDY',
    project,
    scenes,
    shots: shots.map((s) => ({
      ...s,
      // Keep serializable fields clean
      frameId: s.frameId,
    })),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const slug = sanitizeFileName(project.movieTitle);
  triggerDownload(blob, `${slug}_project.json`);
}

export async function exportProjectZip(
  project: StudyProject,
  scenes: StudyScene[],
  shots: StudyShot[]
): Promise<void> {
  const zip = new JSZip();
  const projectFolderName = sanitizeFileName(`${project.movieTitle}_${project.studyTitle}`);
  const root = zip.folder('FRAME_STUDY')?.folder(projectFolderName);
  if (!root) throw new Error('Unable to initialize ZIP archive');

  const framesFolder = root.folder('Frames');
  const storedFrames = await getProjectFrames(project.id);
  const frameMap = new Map(storedFrames.map((f) => [f.id, f]));

  const payload = {
    exportedAt: new Date().toISOString(),
    application: 'FRAME STUDY',
    project,
    scenes,
    shots,
  };
  root.file('project.json', JSON.stringify(payload, null, 2));
  root.file('shot-list.csv', buildCsvContent(shots));

  for (const shot of shots) {
    const tcSlug = formatFilenameTimecode(shot.timestampSeconds);
    const numSlug = String(shot.shotNumber).padStart(3, '0');
    const stored = shot.frameId ? frameMap.get(shot.frameId) : undefined;
    if (stored) {
      const ext = stored.mimeType.includes('jpeg') ? 'jpg' : 'png';
      framesFolder?.file(`Shot_${numSlug}_${tcSlug}.${ext}`, stored.blob);
    } else if (shot.fallbackImageUrl) {
      try {
        const res = await fetch(shot.fallbackImageUrl);
        if (res.ok) {
          const blob = await res.blob();
          framesFolder?.file(`Shot_${numSlug}_${tcSlug}.jpg`, blob);
        }
      } catch {
        // Ignore unavailable fallback image
      }
    }
  }

  const content = await zip.generateAsync({ type: 'blob' });
  triggerDownload(content, `FRAME_STUDY_${projectFolderName}.zip`);
}

export async function exportProjectPdf(
  project: StudyProject,
  shots: StudyShot[],
  frameUrls: Record<string, string>
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;

  const paintPageBackground = () => {
    doc.setFillColor(17, 17, 17);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
  };

  paintPageBackground();

  // Header
  doc.setTextColor(153, 153, 153);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('FRAME STUDY MONOGRAPH', margin, 18);

  doc.setTextColor(244, 240, 231);
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.text(`${project.movieTitle.toUpperCase()} — ${project.studyTitle}`, margin, 27);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(162, 160, 154);
  const metaLine = [
    project.director ? `Director: ${project.director}` : null,
    project.cinematographer ? `Cinematographer: ${project.cinematographer}` : null,
    project.releaseYear ? `Year: ${project.releaseYear}` : null,
    project.genre ? `Genre: ${project.genre}` : null,
  ]
    .filter(Boolean)
    .join('   |   ');
  if (metaLine) {
    doc.text(metaLine, margin, 34);
  }

  const analyzedCount = shots.filter((s) => s.analyzed).length;
  doc.setFontSize(8);
  doc.text(
    `${shots.length} CAPTURED FRAMES   ·   ${analyzedCount} ANALYZED   ·   STUDY DURATION: ${formatTimecode(project.studyDurationSeconds)}`,
    margin,
    40
  );

  doc.setDrawColor(56, 56, 56);
  doc.line(margin, 44, pageWidth - margin, 44);

  let cursorY = 51;

  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    const blockHeight = 68;
    if (cursorY + blockHeight > pageHeight - 16) {
      doc.addPage();
      paintPageBackground();
      cursorY = 18;
    }

    // Frame thumbnail on left
    const imgW = 68;
    const imgH = 38.25;
    const srcUrl = frameUrls[shot.id] || shot.fallbackImageUrl;
    let imgData: string | null = null;
    if (srcUrl) {
      imgData = await urlToDataUrl(srcUrl);
    }

    doc.setFillColor(27, 27, 27);
    doc.setDrawColor(56, 56, 56);
    doc.rect(margin, cursorY, imgW, imgH, 'FD');

    if (imgData) {
      const format = imgData.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      try {
        doc.addImage(imgData, format, margin, cursorY, imgW, imgH);
      } catch {
        // Skip unsupported image encoding
      }
    }

    // Details on right
    const textX = margin + imgW + 6;
    const textW = contentWidth - imgW - 6;

    doc.setTextColor(244, 240, 231);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`SHOT ${shot.shotNumber} — ${shot.title.toUpperCase()}`, textX, cursorY + 4);

    doc.setTextColor(180, 74, 56);
    doc.setFontSize(9);
    doc.text(shot.timestampDisplay, pageWidth - margin, cursorY + 4, { align: 'right' });

    doc.setTextColor(153, 153, 153);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    const techSpec = `${shot.shotSize.toUpperCase()}  ·  ${shot.cameraAngle.toUpperCase()}  ·  ${shot.cameraMovement.toUpperCase()}  ·  ${shot.lighting.toUpperCase()}`;
    const specLines = doc.splitTextToSize(techSpec, textW);
    doc.text(specLines, textX, cursorY + 10);

    doc.setTextColor(220, 216, 208);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const bodyText = [shot.description, shot.observations].filter(Boolean).join('\n');
    const bodyLines = doc.splitTextToSize(bodyText || 'No cinematography notes recorded.', textW).slice(0, 6);
    doc.text(bodyLines, textX, cursorY + 18);

    cursorY += Math.max(imgH, 18 + bodyLines.length * 4.2) + 8;

    doc.setDrawColor(42, 42, 42);
    doc.line(margin, cursorY - 3, pageWidth - margin, cursorY - 3);
  }

  const slug = sanitizeFileName(project.movieTitle);
  doc.save(`${slug}_Frame_Study_Report.pdf`);
}
