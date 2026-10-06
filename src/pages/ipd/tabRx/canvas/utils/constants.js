// A4 Dimensions at approx 96 DPI for screen rendering baseline
// A4 is 210mm x 297mm. 
// Aspect Ratio: 1.414
export const A4_BASE_WIDTH = 794; 
export const A4_BASE_HEIGHT = 1123; 

// IPD: page size follows the template. Every page keeps the same logical width
// (A4_BASE_WIDTH, so stroke coordinates and zoom behave the same everywhere) and its
// height comes from the page's aspect ratio (height / width): the background image's
// own ratio for letterhead pages, the paper size (A4 portrait unless rotated) for
// blank pages. Rotate page turns a blank page's orientation, or turns a letterhead
// page a quarter turn (pageMeta.rotated) with its image drawn sideways.
export const A4_ASPECT = A4_BASE_HEIGHT / A4_BASE_WIDTH;

// Paper sizes a blank page can carry. mm is portrait [width, height].
export const PAGE_SIZES = [
  { key: 'A4', label: 'A4', mm: [210, 297] },
  { key: 'A3', label: 'A3', mm: [297, 420] },
  { key: 'A5', label: 'A5', mm: [148, 210] },
  { key: 'Letter', label: 'Letter', mm: [215.9, 279.4] },
];
export const DEFAULT_PAGE_SIZE = { key: 'A4', orientation: 'portrait' };

const sizeByKey = (key) => PAGE_SIZES.find((s) => s.key === key) || PAGE_SIZES[0];

export const normalizePageSize = (size) => ({
  key: sizeByKey(size?.key).key,
  orientation: size?.orientation === 'landscape' ? 'landscape' : 'portrait',
});

export const samePageSize = (a, b) => {
  const x = normalizePageSize(a);
  const y = normalizePageSize(b);
  return x.key === y.key && x.orientation === y.orientation;
};

// Physical size in mm, [width, height], for a paper size + orientation.
export const pageSizeMm = (size) => {
  const { key, orientation } = normalizePageSize(size);
  const [w, h] = sizeByKey(key).mm;
  return orientation === 'landscape' ? [h, w] : [w, h];
};

export const pageSizeAspect = (size) => {
  const [w, h] = pageSizeMm(size);
  return h / w;
};

const validAspect = (a) => (Number.isFinite(a) && a > 0.1 && a < 10 ? a : null);

// Logical size of one page. With a background image the image's natural ratio wins
// (`measuredAspect`, once loaded, inverted when the page is rotated); until then the
// ratio stored with the page is used, so a saved entry reopens at its size without a
// jump. Blank pages use their paper size. Old pages with neither are A4 portrait.
export const getPageDimensions = (pageMeta, measuredAspect = null, hasBackground = false) => {
  let aspect;
  if (hasBackground) {
    const measured = validAspect(measuredAspect);
    aspect =
      (measured && (pageMeta?.rotated ? 1 / measured : measured)) ||
      validAspect(pageMeta?.aspect) ||
      (pageMeta?.rotated ? 1 / A4_ASPECT : A4_ASPECT);
  } else if (pageMeta?.pageSize) {
    aspect = pageSizeAspect(pageMeta.pageSize);
  } else {
    aspect = validAspect(pageMeta?.aspect) || A4_ASPECT;
  }
  return { width: A4_BASE_WIDTH, height: Math.round(A4_BASE_WIDTH * aspect), aspect };
};

export const ZOOM_CONSTRAINTS = {
  MIN: 0.3, // 30% — allows seeing full page height + action buttons on small / multi-page layouts
  MAX: 4.0, // IPD: up to 400% (landscape pages on an iPad need a close zoom to write); the page grows past the screen and scrolls both ways
  WARN: 4.0
};

export const CLINICAL_COLORS = [
  { name: 'Black',      hex: '#000000' },
  { name: 'Grey',       hex: '#545460' }, // Brighter standard blue
  { name: 'LightGrey',        hex: '#A2A2A8' },
  { name: 'Red',      hex: '#EF4444' },
  { name: 'Yellow',    hex: '#F59E0B' }, // Updated to New Primary
  { name: 'Green',       hex: '#10B981' }, // Brand Pink
];

export const HIGHLIGHTER_COLORS = [
  { name: 'Yellow',      hex: '#FCD34D' },
  { name: 'Pint',       hex: '#FCA5A5' }, // Brighter standard blue
  { name: 'Green',        hex: '#86EFAC' },
  { name: 'Grey',      hex: '#94A3B8' },
  { name: 'LightGrey',    hex: '#D1D5DB' }, // Updated to New Primary
  { name: 'White',       hex: '#E5E7EB' }
];

export const THICKNESS_LEVELS = [1, 2, 4, 8, 14, 24];
