import { pdfjs } from "react-pdf";

const A4_WIDTH = 595;
const A4_HEIGHT = 842;
const DIMENSION_TOLERANCE = 10;

export const isA4Size = (width, height) => {
  const isPortrait = 
    Math.abs(width - A4_WIDTH) <= DIMENSION_TOLERANCE && 
    Math.abs(height - A4_HEIGHT) <= DIMENSION_TOLERANCE;
  const isLandscape = 
    Math.abs(width - A4_HEIGHT) <= DIMENSION_TOLERANCE && 
    Math.abs(height - A4_WIDTH) <= DIMENSION_TOLERANCE;
  return isPortrait || isLandscape;
};

export const validateA4Size = async (file) => {
  const fileUrl = URL.createObjectURL(file);
  try {
    const loadingTask = pdfjs.getDocument(fileUrl);
    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    const { width, height } = viewport;
    const isValidSize = isA4Size(width, height);
    if (!isValidSize) {
      return {
        isValid: false,
        error: `PDF dimensions (${Math.round(width)} × ${Math.round(height)} points) do not match A4 size. Please ensure your document is in A4 format.`,
        dimensions: { width, height }
      };
    }
    return {
      isValid: true,
      dimensions: { width, height }
    };
  } catch (error) {
    return {
      isValid: false,
      error: 'Could not read PDF file. Please ensure the file is a valid PDF document.'
    };
  } finally {
    URL.revokeObjectURL(fileUrl);
  }
};

export const validateCanvasFile = async (file) => {
  const errors = [];
  if (file.type !== 'application/pdf') {
    errors.push('Only PDF format is supported');
  }
  if (file.size > 8 * 1024 * 1024) {
    errors.push('File size must be under 8MB');
  }
  if (errors.length > 0) {
    return { isValid: false, errors };
  }
  const a4Result = await validateA4Size(file);
  if (!a4Result.isValid) {
    errors.push(a4Result.error);
  }
  return {
    isValid: errors.length === 0,
    errors,
    dimensions: a4Result.dimensions
  };
};

export const formatFileSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const generateUniqueFileName = (originalName) => {
  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  const extension = originalName.split('.').pop();
  const baseName = originalName.replace(/\.[^/.]+$/, "");
  return `${baseName}_${timestamp}_${randomSuffix}.${extension}`;
}; 
// ---- Any paper size (IPD Tab Form templates only) -------------------------------
// OPD keeps validateCanvasFile (A4 PDF only). The IPD upload drawer passes
// allowAnyPaperSize and uses these instead: PDFs and images of any common paper
// size, with the size and orientation detected per page.

// Portrait sizes in PDF points (1/72 inch).
export const PAPER_SIZES = [
  { key: 'A5', w: 420, h: 595 },
  { key: 'A4', w: 595, h: 842 },
  { key: 'A3', w: 842, h: 1191 },
  { key: 'A2', w: 1191, h: 1684 },
  { key: 'Letter', w: 612, h: 792 },
  { key: 'Legal', w: 612, h: 1008 },
];
const PAPER_TOLERANCE = 0.03; // 3% per side
const POINTS_PER_MM = 72 / 25.4;
export const ANY_SIZE_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const near = (a, b) => Math.abs(a - b) / b <= PAPER_TOLERANCE;

// Paper size and orientation of one page.
// - PDF pages pass their size in points (`unit: 'pt'`): matched by exact size, so
//   A4 and A3 are told apart.
// - Images pass pixels (`unit: 'px'`): only the ratio is known, so every A size
//   reads as "A size" (A5 to A2 share one ratio), Letter and Legal by their ratio.
// Returns { key, label, orientation, aspect (height / width), tag }.
export const detectPaperSize = (width, height, unit = 'pt') => {
  const orientation = width > height ? 'landscape' : 'portrait';
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  const aspect = height / width;
  let key = null;
  let label = null;
  if (unit === 'pt') {
    const match = PAPER_SIZES.find((p) => near(short, p.w) && near(long, p.h));
    if (match) {
      key = match.key;
      label = match.key;
    }
  } else {
    const ratio = long / short;
    if (near(ratio, Math.SQRT2)) {
      key = 'A';
      label = 'A size';
    } else if (near(ratio, 792 / 612)) {
      key = 'Letter';
      label = 'Letter';
    } else if (near(ratio, 1008 / 612)) {
      key = 'Legal';
      label = 'Legal';
    }
  }
  if (!label) {
    key = 'Custom';
    label =
      unit === 'pt'
        ? `Custom (${Math.round(width / POINTS_PER_MM)} x ${Math.round(height / POINTS_PER_MM)} mm)`
        : `Custom (${Math.round(width)} x ${Math.round(height)} px)`;
  }
  const orientationLabel = orientation === 'landscape' ? 'Landscape' : 'Portrait';
  return { key, label, orientation, aspect, tag: `${label} · ${orientationLabel}` };
};

// The same page turned a quarter: sides swap, size name stays.
export const rotatePaperSize = (paper) => {
  if (!paper) return paper;
  const orientation = paper.orientation === 'landscape' ? 'portrait' : 'landscape';
  const label = paper.label.replace(/\((\d+) x (\d+) (mm|px)\)/, '($2 x $1 $3)');
  return {
    ...paper,
    label,
    orientation,
    aspect: 1 / paper.aspect,
    tag: `${label} · ${orientation === 'landscape' ? 'Landscape' : 'Portrait'}`,
  };
};

// Turns an image data URL by quarter turns clockwise; resolves a JPEG data URL
// and its new pixel size.
export const rotateImageDataUrl = (dataUrl, quarterTurns = 1) =>
  new Promise((resolve, reject) => {
    const turns = ((quarterTurns % 4) + 4) % 4;
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (!turns) {
        resolve({ dataUrl, width: w, height: h });
        return;
      }
      const sideways = turns % 2 === 1;
      const canvas = document.createElement('canvas');
      canvas.width = sideways ? h : w;
      canvas.height = sideways ? w : h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((turns * Math.PI) / 2);
      ctx.drawImage(img, -w / 2, -h / 2);
      resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.85), width: canvas.width, height: canvas.height });
    };
    img.onerror = () => reject(new Error('Could not read the page image'));
    img.src = dataUrl;
  });

// Reads an uploaded image file as one page (white background, JPEG, longest side
// at most `maxSide` px so large photos stay a sensible size).
export const imageFileToPage = (file, maxSide = 2480) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve({
        dataUrl: canvas.toDataURL('image/jpeg', 0.85),
        width: canvas.width,
        height: canvas.height,
        paper: detectPaperSize(img.naturalWidth, img.naturalHeight, 'px'),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read the image'));
    };
    img.src = url;
  });

// Like validateCanvasFile, without the A4 check, and images are accepted too.
export const validateCanvasFileAnySize = async (file) => {
  const errors = [];
  const isPdf = file?.type === 'application/pdf';
  if (!isPdf && !ANY_SIZE_IMAGE_TYPES.includes(file?.type)) {
    errors.push('Only PDF format or images are supported');
  }
  if (file?.size > 8 * 1024 * 1024) {
    errors.push('File size must be under 8MB');
  }
  return { isValid: errors.length === 0, errors, dimensions: null, isPdf };
};
