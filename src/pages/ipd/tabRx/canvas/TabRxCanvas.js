import React, { useState, useEffect, useLayoutEffect, useCallback, useRef, useImperativeHandle, forwardRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import CanvasEngine from './CanvasEngine';
import Toolbar from './Toolbar';
import TemplateSidebar, { TEMPLATE_DRAWER_WIDTH } from './TemplateSidebar';
import { readView, writeView } from '../utils/viewMemory';
import RxTemplateUploadDrawer from '../../../smartSync/components/RxTemplateUploadDrawer';
import { useLocation } from 'react-router-dom';
import { addTemplateToForm } from './templateForms';
import {
  ConfirmDialog,
  LoadingIndicator,
  TesseractThemeProvider,
  TPLibraryIcon,
} from '@dhspl-tatvacare/tesseract-ui';
import '@dhspl-tatvacare/tesseract-ui/styles.css';
import '../components/useTabRxConfirm.scss';
import { getTemplates, setMetadata } from './services/templateService';
import {
  DEFAULT_PAGE_SIZE,
  ZOOM_CONSTRAINTS,
  getPageDimensions,
  normalizePageSize,
} from './utils/constants';
import { generateId } from './utils/geometry';
import { generateStandardTemplateBackground } from './utils/standardTemplateHelper';
import { withPrescoPageImages } from './utils/prescoPdfPages';

import './TabRxCanvas.scss';
import toast from "../components/tabRxToast";

const INITIAL_TOOL_SETTINGS = {
  activeTool: 'pen',
  color: '#000000',
  thickness: 2,
  brushType: 'fine',
  eraserSize: 20,
  fontSize: 16
};

const TabRxCanvas = forwardRef(({
  patient = null,
  profile = null,
  initialTemplateId = 'blank',
  onSave = null,
  onExit = null,
  backgroundImage = null,
  showTemplateDrawer = true,
  onToggleTemplateDrawer = null,
  onContentChange = null,
  onTemplateChange = null,
  // IPD: called only when the doctor picks a letterhead themselves (sidebar, upload),
  // never for the initial or restored template, so hosts can remember real choices.
  onTemplatePick = null,
  backgroundImages = [],
  lockTemplateSelection = false,
  lockedTemplateId = null,
  metadataLoaded = false,
  isSelectLetterHead = null,
  userFormatPref = null,
  // In edit mode, backend custom_ss_data is used to initialize page metadata (page_type/template_page_index)
  // so submission payload stays consistent with what was originally rendered.
  customSSData = null,
  // IPD: previously saved getCanvasData() snapshot. Restores real strokes (not flattened
  // images) so a returning doctor can keep editing, erasing and undoing the same ink.
  initialCanvasData = null,
  // IPD: width (px) of a host side panel docked on the right (e.g. typed notes).
  rightInset = 0,
  // IPD: extra left space (px) the host reserves beside the floating toolbar.
  leftInset = 0,
  // Session view memory: scroll position is kept per entry under this key; zoom
  // and tool settings are the doctor's preference across entries.
  viewKey = null,
  // IPD v2: bumped by the host to remount only the Toolbar after it rewrites the saved toolbar
  // layout (portrait docks it at the bottom, landscape on the left). Canvas state is untouched.
  toolbarKey = 0,
}, ref) => {
  // IPD: blank pages start as A4 portrait; Rotate page turns them to landscape.
  // Letterhead pages take the shape of their own image.
  const blankPage = (id, pageSize = DEFAULT_PAGE_SIZE) => ({
    id,
    type: 'blank',
    templateId: null,
    templateImageIndex: null,
    pageSize: normalizePageSize(pageSize),
  });

  // Application State - Multi-page support
  // Pages metadata: Array of page objects with { id, type: 'blank' | 'template', templateId, templateImageIndex }
  const hasInitialCanvasData = Array.isArray(initialCanvasData?.pagesMetadata) && initialCanvasData.pagesMetadata.length > 0;
  const [pagesMetadata, setPagesMetadata] = useState(() =>
    hasInitialCanvasData
      ? initialCanvasData.pagesMetadata
      : [blankPage(generateId())]
  );

  // Store strokes and textElements per page: { [pageId]: data }
  const [strokesByPage, setStrokesByPage] = useState(() => (hasInitialCanvasData ? initialCanvasData.strokesByPage || {} : {}));
  const [textElementsByPage, setTextElementsByPage] = useState(() => (hasInitialCanvasData ? initialCanvasData.textElementsByPage || {} : {}));
  const [currentPageIndex, setCurrentPageIndex] = useState(0);

  // Initialize strokes and textElements for all pages in metadata
  useEffect(() => {
    setStrokesByPage(prev => {
      const updated = { ...prev };
      pagesMetadata.forEach(page => {
        if (!updated[page.id]) {
          updated[page.id] = [];
        }
      });
      return updated;
    });
    setTextElementsByPage(prev => {
      const updated = { ...prev };
      pagesMetadata.forEach(page => {
        if (!updated[page.id]) {
          updated[page.id] = [];
        }
      });
      return updated;
    });
  }, [pagesMetadata]);

  // Current page data (derived from page-specific state)
  const currentPageId = pagesMetadata[currentPageIndex]?.id;
  const strokes = currentPageId ? (strokesByPage[currentPageId] || []) : [];
  const textElements = currentPageId ? (textElementsByPage[currentPageId] || []) : [];

  // Global stroke-level undo/redo across ALL pages (last added stroke wins)
  // Each entry: { pageId, stroke }
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  // Per-page token to force CanvasEngine to accept intentional "shrinking strokes" updates (undo)
  const [forceStrokesSyncByPage, setForceStrokesSyncByPage] = useState({});

  // Viewport State
  const [zoomLevel, setZoomLevel] = useState(1.0);
  const fitZoomRef = useRef(null);
  const [panOffset, setPanOffset] = useState({ x: 20, y: 20 });

  // Tool State
  const [toolSettings, setToolSettings] = useState(() => {
    try {
      const saved = JSON.parse(readView('editor:tools') || 'null');
      return saved && typeof saved === 'object' ? { ...INITIAL_TOOL_SETTINGS, ...saved } : INITIAL_TOOL_SETTINGS;
    } catch (e) {
      return INITIAL_TOOL_SETTINGS;
    }
  });
  useEffect(() => {
    writeView('editor:tools', JSON.stringify(toolSettings));
  }, [toolSettings]);
  const [showToolbarSettings, setShowToolbarSettings] = useState(false);

  // UI State
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');

  // Template State
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    hasInitialCanvasData ? initialCanvasData.selectedTemplateId || initialTemplateId : initialTemplateId
  );

  // Keep parent page state in sync with template changes from sidebar/canvas.
  useEffect(() => {
    if (onTemplateChange) {
      onTemplateChange(selectedTemplateId || null);
    }
  }, [selectedTemplateId, onTemplateChange]);
  const [templates, setTemplates] = useState([]);
  const [uploadCanvasDrawer, setUploadCanvasDrawer] = useState(false);
  const hasAppliedDrawerPreferenceRef = useRef(false);

  // Prevent re-hydrating from edit backend metadata after the user switches templates/pages.
  const didHydrateFromEditRef = useRef(hasInitialCanvasData);
  // One-shot: boot/pref template apply (Presco rasterize) — avoid re-entry while pages update.
  const didApplyInitialTemplateRef = useRef(false);
  const lastInitialTemplateIdRef = useRef(initialTemplateId);

  // Sync with prop when it arrives from parent (e.g. backend metadata). Never wipe pages/strokes
  // once the user has real work — parent prop can update later and would otherwise clear everything.
  useEffect(() => {
    if (!initialTemplateId || initialTemplateId === selectedTemplateId) return;

    const hasUserWork =
      pagesMetadata.length > 1 ||
      // Saved Presco page images loaded as custom backgrounds — never wipe on
      // a late initialTemplateId change from letterhead prefs.
      pagesMetadata.some((p) => !!p?.customImage) ||
      Object.values(strokesByPage).some((arr) => (arr || []).length > 0) ||
      Object.values(textElementsByPage).some((arr) =>
        (arr || []).some((el) => el?.content && el.content.trim().length > 0),
      );
    if (hasUserWork) {
      return;
    }

    if (lastInitialTemplateIdRef.current !== initialTemplateId) {
      lastInitialTemplateIdRef.current = initialTemplateId;
      didApplyInitialTemplateRef.current = false;
    }

    setSelectedTemplateId(initialTemplateId);
    setCurrentPageIndex(0);

    const newPageId = generateId();
    if (initialTemplateId === 'blank') {
      setPagesMetadata([{ ...blankPage(newPageId), templateId: 'blank' }]);
    } else if (initialTemplateId === 'standard') {
      setPagesMetadata([{ id: newPageId, type: 'template', templateId: 'standard', templateImageIndex: null }]);
    } else {
      setPagesMetadata([{ id: newPageId, type: 'template', templateId: initialTemplateId, templateImageIndex: null }]);
    }
    setStrokesByPage({ [newPageId]: [] });
    setTextElementsByPage({ [newPageId]: [] });
  }, [initialTemplateId]);

  // Handle external multi-page custom background images
  const backgroundImagesStr = backgroundImages ? backgroundImages.join(',') : '';
  useEffect(() => {
    if (backgroundImages && backgroundImages.length > 0) {
      // Edit mode hydration: use backend custom_ss_data to build template page metadata.
      // Also attach smartRx background images (customImage) so existing content is preserved visually.
      if (
        customSSData?.template_id &&
        Array.isArray(customSSData?.pages) &&
        customSSData.pages.length > 0 &&
        !didHydrateFromEditRef.current
      ) {
        const templateId = customSSData.template_id;
        const backendPages = customSSData.pages;

        const newPages = backendPages.map((p, i) => {
          const pageType = p?.page_type;
          const customImage = backgroundImages[i] || null;

          if (pageType === 'blank') {
            return {
              id: generateId(),
              type: 'blank',
              templateId: null,
              templateImageIndex: null,
              customImage,
            };
          }

          return {
            id: generateId(),
            type: 'template',
            templateId,
            templateImageIndex:
              p?.template_page_index !== null && p?.template_page_index !== undefined
                ? p.template_page_index
                : null,
            customImage,
          };
        });

        setCurrentPageIndex(0);
        setPagesMetadata(newPages);

        const newStrokes = {};
        const newTextElements = {};
        newPages.forEach((page) => {
          newStrokes[page.id] = [];
          newTextElements[page.id] = [];
        });

        setStrokesByPage(newStrokes);
        setTextElementsByPage(newTextElements);

        setSelectedTemplateId(templateId);
        didHydrateFromEditRef.current = true;
        return;
      }

      // Check if we already have the same number of 'custom' pages with the same image content
      // Ignore if we manually added more pages than what was initially passed
      const hasInitialImages = backgroundImages.every((img, i) =>
        pagesMetadata[i]?.type === 'custom' && pagesMetadata[i]?.customImage === img
      );
      if (hasInitialImages && pagesMetadata.length >= backgroundImages.length) return;

      const hasDrawnStrokes = Object.values(strokesByPage).some((a) => (a || []).length > 0);
      const userAddedPages = pagesMetadata.length > backgroundImages.length;
      if (hasDrawnStrokes || userAddedPages) return;

      const newPages = backgroundImages.map((img, i) => ({
        id: generateId(),
        type: 'custom',
        templateId: null,
        templateImageIndex: i,
        customImage: img
      }));

      setCurrentPageIndex(0);
      setPagesMetadata(newPages);

      const newStrokes = {};
      const newTextElements = {};
      newPages.forEach(page => {
        newStrokes[page.id] = [];
        newTextElements[page.id] = [];
      });
      setStrokesByPage(newStrokes);
      setTextElementsByPage(newTextElements);
    }
  }, [backgroundImagesStr, customSSData, pagesMetadata, strokesByPage]);

  // Delete confirmation modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [pageToDeleteIndex, setPageToDeleteIndex] = useState(null);

  // Template switch confirmation modal state
  const [isTemplateSwitchModalOpen, setIsTemplateSwitchModalOpen] = useState(false);
  const [pendingTemplateId, setPendingTemplateId] = useState(null);

  // Loading states for templates API call and per-page background images
  const [isTemplatesLoading, setIsTemplatesLoading] = useState(true); // true on mount — loadTemplates runs immediately
  const [templatesError, setTemplatesError] = useState(false);
  const [isApplyingTemplate, setIsApplyingTemplate] = useState(false); // Presco PDF → page images
  const [pageImageLoading, setPageImageLoading] = useState({});       // { [pageId]: boolean }
  const preloadedUrls = useRef(new Set());                            // avoid re-preloading the same URL
  const [bgAspectByUrl, setBgAspectByUrl] = useState({});            // IPD: { [url]: height / width }
  const applyTemplateGenRef = useRef(0); // ignore stale async selects

  // Refs to access canvas elements for export
  const canvasRefsByPage = useRef({});
  const scrollPagesRef = useRef(null);
  const touchScrollRef = useRef({ active: false, pointerId: null, lastY: 0, lastX: 0 });
  // IPD: two-finger touch pinch in progress on the pages scroller.
  const touchPinchRef = useRef(null);
  const scrollLockRef = useRef({
    locked: false,
    prevOverflowY: '',
    prevTouchAction: '',
    lockedScrollTop: 0,
    scrollEl: null,
    scrollHandler: null,
    lockedAncestors: [],
    // Viewport (Chrome page) scroll lock
    prevBodyPosition: '',
    prevBodyTop: '',
    prevBodyLeft: '',
    prevBodyRight: '',
    prevBodyWidth: '',
    prevBodyOverscroll: '',
    prevHtmlOverscroll: '',
    prevHtmlScrollBehavior: '',
    lockedWindowScrollY: 0,
  });

  // Finger-scroll on the pages scroller (works even when starting on the canvas).
  // We keep native touch-action disabled on the canvas to prevent Chrome from scrolling
  // the viewport during vertical stylus strokes.
  // Supports both vertical and horizontal scroll (needed when zoomed wider than the viewport).
  useEffect(() => {
    const el = scrollPagesRef.current;
    if (!el) return;

    const onPointerDown = (e) => {
      if (e.pointerType !== 'touch') return;
      touchScrollRef.current = {
        active: true,
        pointerId: e.pointerId,
        lastY: e.clientY,
        lastX: e.clientX,
      };
    };

    const onPointerMove = (e) => {
      const s = touchScrollRef.current;
      if (!s.active || s.pointerId !== e.pointerId) return;
      // IPD: two fingers down = pinch zoom (handled below), not a scroll.
      if (touchPinchRef.current) return;
      const dy = e.clientY - s.lastY;
      const dx = e.clientX - s.lastX;

      const maxScrollY = Math.max(0, el.scrollHeight - el.clientHeight);
      const maxScrollX = Math.max(0, el.scrollWidth - el.clientWidth);
      const st = el.scrollTop;
      const sl = el.scrollLeft;
      const nextTop = st - dy;
      const nextLeft = sl - dx;

      // Clamp at edges so we don't feed elastic overscroll into the browser (page scroll / spurious input).
      el.scrollTop = Math.max(0, Math.min(maxScrollY, nextTop));
      el.scrollLeft = Math.max(0, Math.min(maxScrollX, nextLeft));
      s.lastY = e.clientY;
      s.lastX = e.clientX;
      if (e.cancelable) e.preventDefault();
    };

    const end = (e) => {
      const s = touchScrollRef.current;
      if (s.pointerId !== e.pointerId) return;
      touchScrollRef.current = { active: false, pointerId: null, lastY: 0, lastX: 0 };
    };

    el.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    el.addEventListener('pointermove', onPointerMove, { capture: true, passive: false });
    window.addEventListener('pointerup', end, { capture: true, passive: true });
    window.addEventListener('pointercancel', end, { capture: true, passive: true });

    return () => {
      el.removeEventListener('pointerdown', onPointerDown, true);
      el.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('pointerup', end, true);
      window.removeEventListener('pointercancel', end, true);
    };
  }, []);

  // Chrome mobile browser (not in-app WebView): lock document scroll + overscroll while this screen is mounted.
  // Inner `.canvas-pages-scroll` still scrolls; the viewport/page should not move or pull-to-refresh.
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prev = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      htmlHeight: html.style.height,
      bodyHeight: body.style.height,
      htmlOverscroll: html.style.overscrollBehavior,
      bodyOverscroll: body.style.overscrollBehavior,
    };
    html.classList.add('tab-rx-canvas-document-lock');
    body.classList.add('tab-rx-canvas-document-lock');
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    html.style.height = '100%';
    body.style.height = '100%';
    html.style.overscrollBehavior = 'none';
    body.style.overscrollBehavior = 'none';
    return () => {
      html.classList.remove('tab-rx-canvas-document-lock');
      body.classList.remove('tab-rx-canvas-document-lock');
      html.style.overflow = prev.htmlOverflow;
      body.style.overflow = prev.bodyOverflow;
      html.style.height = prev.htmlHeight;
      body.style.height = prev.bodyHeight;
      html.style.overscrollBehavior = prev.htmlOverscroll;
      body.style.overscrollBehavior = prev.bodyOverscroll;
    };
  }, []);

  // Capture-phase: Chrome may treat vertical pen drags as scroll unless default is prevented early.
  useEffect(() => {
    const inCanvasPage = (target) =>
      target && typeof target.closest === 'function' && target.closest('.tab-rx-canvas-page');

    const blockPenChromeScroll = (e) => {
      if (e.pointerType !== 'pen') return;
      if (!inCanvasPage(e.target)) return;
      if (e.cancelable) e.preventDefault();
    };

    window.addEventListener('pointerdown', blockPenChromeScroll, { capture: true, passive: false });
    window.addEventListener('pointermove', blockPenChromeScroll, { capture: true, passive: false });

    return () => {
      window.removeEventListener('pointerdown', blockPenChromeScroll, true);
      window.removeEventListener('pointermove', blockPenChromeScroll, true);
    };
  }, []);

  // iPad Safari: rubber-band overscroll + scroll-assist can still run on the touch pipeline.
  // Apple Pencil often uses Touch.touchType === 'stylus' — preventDefault stops bounce/chaining
  // so the next stroke doesn't start with a spurious vertical spike. (In-app WKWebView usually disables bounce.)
  useEffect(() => {
    const isIOS =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!isIOS) return;

    const onTouchMove = (e) => {
      if (!e.target || typeof e.target.closest !== 'function') return;
      if (!e.target.closest('.tab-rx-canvas-page')) return;
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      if (t.touchType === 'stylus' && e.cancelable) {
        e.preventDefault();
      }
    };

    window.addEventListener('touchmove', onTouchMove, { capture: true, passive: false });
    return () => window.removeEventListener('touchmove', onTouchMove, true);
  }, []);

  // IPD: page size lookup (set further down, once templates and image sizes are known).
  const getPageSizeRef = useRef(() => getPageDimensions(null));

  // Expose export method via ref
  useImperativeHandle(ref, () => ({
    exportToImages: async () => {
      const files = [];
      const blobs = [];
      // IPD: which page each blob came from, so hosts can keep only pages with ink.
      const pageIds = [];

      for (let i = 0; i < pagesMetadata.length; i++) {
        const pageMeta = pagesMetadata[i];
        const pageId = pageMeta.id;
        const canvasEngineRef = canvasRefsByPage.current[pageId];

        if (!canvasEngineRef || typeof canvasEngineRef.getCanvas !== 'function') {
          console.warn(`⚠️ [TabRxCanvas] No valid ref for page ${i + 1}:`, {
            hasRef: !!canvasEngineRef,
            hasGetCanvas: typeof canvasEngineRef?.getCanvas === 'function'
          });
          continue;
        }

        // Get the actual canvas element from CanvasEngine
        // Note: canvasEngineRef is the imperative handle object (not a ref with .current)
        // It directly has getCanvas() method
        const canvas = canvasEngineRef.getCanvas();

        if (!canvas) {
          console.warn(`⚠️ [TabRxCanvas] No canvas element for page ${i + 1}`);
          continue;
        }

        try {
          const hasStrokes = strokesByPage[pageId]?.length > 0;
          const hasText = textElementsByPage[pageId]?.some(
            (el) => el.content && el.content.trim().length > 0
          );
          const hasContent = hasStrokes || hasText;
          const bgUrl = getPageBackgroundUrl(pageMeta, i);
          // Presco form images (and any template bg): composite via fallback so
          // upload always gets ink + form, not a blank/tainted live canvas.
          let blob;
          if (bgUrl) {
            blob = await exportCanvasWithFallback(
              pageMeta,
              strokesByPage[pageId] || [],
              textElementsByPage[pageId] || [],
              i
            );
          } else {
            try {
              blob = await new Promise((resolve, reject) => {
                canvas.toBlob((b) => {
                  if (b) resolve(b);
                  else reject(new Error("Canvas to Blob conversion failed"));
                }, "image/jpeg", 0.95);
              });
            } catch (taintedError) {
              if (
                taintedError.message?.includes("Tainted") ||
                taintedError.name === "SecurityError"
              ) {
                console.warn(
                  `⚠️ [TabRxCanvas] Canvas tainted for page ${i + 1}, using fallback export`
                );
                blob = await exportCanvasWithFallback(
                  pageMeta,
                  strokesByPage[pageId] || [],
                  textElementsByPage[pageId] || [],
                  i
                );
              } else {
                throw taintedError;
              }
            }
          }

          if (!blob?.size) {
            console.warn(`⚠️ [TabRxCanvas] Empty blob for page ${i + 1}`);
            continue;
          }

          // Upload every canvas page (form background ± ink), not only inked ones.
          const fileName = `${uuidv4()}.jpeg`;
          const file = new File([blob], fileName, { type: "image/jpeg" });
          blobs.push(blob);
          files.push(file);
          pageIds.push(pageId);
          if (!hasContent && file.size <= 5 * 1000) {
            console.warn(
              `⚠️ [TabRxCanvas] Page ${i + 1} exported with little content (${file.size}B)`
            );
          }
        } catch (error) {
          console.error(`❌ [TabRxCanvas] Error converting canvas for page ${i + 1}:`, error);
        }
      }

      return { files, blobs, pageIds };
    },
    getCanvasData: () => {
      const selectedTemplateTitle =
        selectedTemplateId === "blank"
          ? "Blank"
          : selectedTemplateId === "standard"
            ? "Standard"
            : templates.find((t) => t.id === selectedTemplateId)?.title ||
              templates.find((t) => t.id === selectedTemplateId)?.name ||
              null;
      return {
        // IPD: each page keeps its size, so a saved entry reopens at the same shape.
        pagesMetadata: pagesMetadata.map((page, i) => {
          const { aspect } = getPageSizeRef.current(page, i);
          return { ...page, aspect: Math.round(aspect * 10000) / 10000 };
        }),
        strokesByPage,
        textElementsByPage,
        selectedTemplateId,
        selectedTemplateTitle,
      };
    },
    clearCanvas: () => {
      // Reset to blank canvas
      const newPageId = generateId();
      setPagesMetadata([blankPage(newPageId)]);
      setStrokesByPage({ [newPageId]: [] });
      setTextElementsByPage({ [newPageId]: [] });
      setCurrentPageIndex(0);
      setSelectedTemplateId('blank');
      // Notify parent that content is cleared
      if (onContentChange) {
        onContentChange(false);
      }
    }
  }), [pagesMetadata, strokesByPage, textElementsByPage, selectedTemplateId, templates, onContentChange]);

  // Helper to fit canvas to available space
  // `userFit`: the toolbar's Fit button (drops a remembered zoom). Otherwise a zoom
  // the doctor set earlier this session is kept.
  const hasFittedInitially = useRef(false);
  const fitCanvasToScreen = useCallback((userFit = false) => {
    const viewport = scrollPagesRef.current;
    if (!viewport) return;
    const drawerWidth = Math.max(showTemplateDrawer ? TEMPLATE_DRAWER_WIDTH : 0, rightInset);
    const page = pagesMetadata[currentPageIndex] || pagesMetadata[0];
    const { width, height } = getPageSizeRef.current(page, currentPageIndex);
    // Measure the actual canvas viewport, not the entire browser. Fit both axes:
    // width-only fit enlarged portrait sheets to >240% on desktop monitors.
    const availableWidth = Math.max(1, viewport.clientWidth - drawerWidth - 24);
    const availableHeight = Math.max(1, viewport.clientHeight - 48);
    let optimalZoom = Math.min(availableWidth / width, availableHeight / height, 1);
    optimalZoom = Math.min(Math.max(optimalZoom, ZOOM_CONSTRAINTS.MIN), ZOOM_CONSTRAINTS.MAX);
    if (userFit === true) {
      writeView('editor:zoom', 'fit');
    } else {
      const saved = Number(readView('editor:zoom'));
      if (saved) optimalZoom = Math.min(Math.max(saved, ZOOM_CONSTRAINTS.MIN), ZOOM_CONSTRAINTS.MAX);
    }
    fitZoomRef.current = optimalZoom;
    setZoomLevel(optimalZoom);
    if (userFit === true || !hasFittedInitially.current) {
      setPanOffset({ x: 0, y: 0 });
      hasFittedInitially.current = true;
    }
  }, [showTemplateDrawer, rightInset, pagesMetadata, currentPageIndex, bgAspectByUrl]);

  useEffect(() => {
    fitCanvasToScreen();
  }, [fitCanvasToScreen]);

  useEffect(() => {
    const viewport = scrollPagesRef.current;
    if (!viewport) return undefined;
    const observer = new ResizeObserver(() => fitCanvasToScreen());
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [fitCanvasToScreen]);

  // Remember a zoom the doctor sets (buttons, pinch, wheel); fitting does not count.
  const previousZoomRef = useRef(zoomLevel);
  useEffect(() => {
    // The initial default zoom is not a user choice; avoid overwriting 'fit'
    // before the first measured zoom has reached state.
    if (previousZoomRef.current === zoomLevel) return;
    previousZoomRef.current = zoomLevel;
    if (fitZoomRef.current != null && Math.abs(zoomLevel - fitZoomRef.current) < 0.001) return;
    writeView('editor:zoom', String(zoomLevel));
  }, [zoomLevel]);

  // Pinch to zoom anywhere in the page area (trackpad pinch = Ctrl + wheel in
  // Chrome / Edge / Firefox, gesture events in Safari), anchored on the pointer so
  // the spot under the fingers stays put. Touch pinch is handled by CanvasEngine.
  const zoomRef = useRef(zoomLevel);
  zoomRef.current = zoomLevel;
  const zoomAnchorRef = useRef(null);
  const zoomAround = useCallback((nextZoom, clientX, clientY) => {
    const el = scrollPagesRef.current;
    const prev = zoomRef.current;
    const clamped = Math.min(Math.max(nextZoom, ZOOM_CONSTRAINTS.MIN), ZOOM_CONSTRAINTS.MAX);
    if (!el || Math.abs(clamped - prev) < 0.0005) return;
    const rect = el.getBoundingClientRect();
    zoomAnchorRef.current = { x: clientX - rect.left, y: clientY - rect.top, from: prev, to: clamped };
    setZoomLevel(clamped);
  }, []);
  useLayoutEffect(() => {
    const a = zoomAnchorRef.current;
    const el = scrollPagesRef.current;
    if (!a || !el || Math.abs(a.to - zoomLevel) > 0.0005) return;
    zoomAnchorRef.current = null;
    const k = a.to / a.from;
    el.scrollLeft = (el.scrollLeft + a.x) * k - a.x;
    el.scrollTop = (el.scrollTop + a.y) * k - a.y;
  }, [zoomLevel]);
  useEffect(() => {
    const el = scrollPagesRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      e.stopPropagation(); // the page canvas would zoom again without the anchor
      zoomAround(zoomRef.current * Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
    };
    let gestureStart = null;
    const onGestureStart = (e) => {
      e.preventDefault();
      gestureStart = zoomRef.current;
    };
    const onGestureChange = (e) => {
      if (gestureStart == null) return;
      e.preventDefault();
      // iPad Safari also fires gesture events for a touch pinch; that is handled by
      // the touch pinch below (with two-finger pan), so only zoom here otherwise.
      if (touchPinchRef.current) return;
      zoomAround(gestureStart * e.scale, e.clientX, e.clientY);
    };
    const onGestureEnd = () => {
      gestureStart = null;
    };
    el.addEventListener('wheel', onWheel, { passive: false, capture: true });
    el.addEventListener('gesturestart', onGestureStart);
    el.addEventListener('gesturechange', onGestureChange);
    el.addEventListener('gestureend', onGestureEnd);
    return () => {
      el.removeEventListener('wheel', onWheel, { capture: true });
      el.removeEventListener('gesturestart', onGestureStart);
      el.removeEventListener('gesturechange', onGestureChange);
      el.removeEventListener('gestureend', onGestureEnd);
    };
  }, [zoomAround]);

  // IPD: two-finger touch pinch (iPad, Android tablets) anywhere on the pages,
  // anchored between the fingers, with two-finger pan. Up to ZOOM_CONSTRAINTS.MAX;
  // a page wider than the screen scrolls both ways (see .canvas-pages-scroll).
  useEffect(() => {
    const el = scrollPagesRef.current;
    if (!el) return undefined;
    const mid = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1;
    const onStart = (e) => {
      if (e.touches.length !== 2) return;
      touchPinchRef.current = { d: dist(e.touches), z: zoomRef.current, mid: mid(e.touches) };
      if (e.cancelable) e.preventDefault();
    };
    const onMove = (e) => {
      const p = touchPinchRef.current;
      if (!p || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      const m = mid(e.touches);
      el.scrollLeft -= m.x - p.mid.x;
      el.scrollTop -= m.y - p.mid.y;
      p.mid = m;
      zoomAround(p.z * (dist(e.touches) / p.d), m.x, m.y);
    };
    const onEnd = (e) => {
      if (!touchPinchRef.current || e.touches.length >= 2) return;
      touchPinchRef.current = null;
      // The finger left on the glass starts a fresh scroll instead of jumping.
      touchScrollRef.current = { active: false, pointerId: null, lastY: 0, lastX: 0 };
    };
    el.addEventListener('touchstart', onStart, { passive: false, capture: true });
    el.addEventListener('touchmove', onMove, { passive: false, capture: true });
    el.addEventListener('touchend', onEnd, { capture: true });
    el.addEventListener('touchcancel', onEnd, { capture: true });
    return () => {
      el.removeEventListener('touchstart', onStart, { capture: true });
      el.removeEventListener('touchmove', onMove, { capture: true });
      el.removeEventListener('touchend', onEnd, { capture: true });
      el.removeEventListener('touchcancel', onEnd, { capture: true });
    };
  }, [zoomAround]);

  // Scroll position per entry: saved while scrolling, restored once the pages are in.
  const scrollRestoredRef = useRef(false);
  const handlePagesScroll = (e) => {
    if (viewKey) writeView(`editor:${viewKey}:scroll`, String(Math.round(e.currentTarget.scrollTop)));
  };
  useEffect(() => {
    if (!viewKey || scrollRestoredRef.current || !pagesMetadata.length) return undefined;
    const y = Number(readView(`editor:${viewKey}:scroll`) || 0);
    const raf = requestAnimationFrame(() => {
      if (scrollPagesRef.current) {
        scrollPagesRef.current.scrollTop = y;
        scrollRestoredRef.current = true;
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [viewKey, pagesMetadata.length]);

  // IPD: which form is being written (route state). Progress Notes → Presco templates.
  const { state: routeState } = useLocation();
  const uploadFormKey = routeState?.formKey || 'progress';

  // Progress Notes: Presco GET /templates. Other forms: smart-sync letterheads (legacy).
  // A failed load is shown in the sidebar with Retry instead of an empty list.
  const loadTemplates = useCallback(async () => {
    setIsTemplatesLoading(true);
    setTemplatesError(false);
    try {
      const result = await getTemplates({ formKey: uploadFormKey });
      if (result?.success) {
        setTemplates(result.data || []);
      } else {
        setTemplatesError(true);
      }
    } catch (error) {
      console.error('Error loading templates:', error);
      setTemplatesError(true);
    } finally {
      setIsTemplatesLoading(false);
    }
  }, [uploadFormKey]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  // Apply first-time/returning-user drawer default from metadata fetched in TabRx.
  // First-time users (isSelectLetterHead === false) should see expanded sidebar once.
  useEffect(() => {
    if (!metadataLoaded || hasAppliedDrawerPreferenceRef.current) return;

    const shouldShowDrawer = isSelectLetterHead === false;

    if (shouldShowDrawer && !showTemplateDrawer && onToggleTemplateDrawer) {
      onToggleTemplateDrawer();
    } else if (!shouldShowDrawer && showTemplateDrawer && onToggleTemplateDrawer) {
      onToggleTemplateDrawer();
    }

    if (isSelectLetterHead === false) {
      setMetadata(userFormatPref, true).catch((error) => {
        console.error('Error updating isSelectLetterHead metadata:', error);
      });
    }

    hasAppliedDrawerPreferenceRef.current = true;
  }, [metadataLoaded, isSelectLetterHead, userFormatPref, showTemplateDrawer, onToggleTemplateDrawer]);

  // Get background image for a specific page metadata
  const getBackgroundForPage = useCallback((pageMeta) => {
    if (!pageMeta || pageMeta.type === 'blank') {
      return null;
    }

    if (pageMeta.type === 'template' && pageMeta.templateId) {
      if (pageMeta.templateId === 'standard') {
        return generateStandardTemplateBackground(profile);
      }

      const template = templates.find(t => t.id === pageMeta.templateId);
      if (!template) {
        return null;
      }

      const imageIndex = pageMeta.templateImageIndex ?? 0;

      if (template.uploaded_files && template.uploaded_files.length > 0) {
        const file = template.uploaded_files[imageIndex];
        if (file) {
          return file.file_url || file.url || null;
        }
      } else if (template.pages && template.pages.length > 0) {
        const page = template.pages[imageIndex];
        if (page) {
          return typeof page === 'string' ? page : page.imageUrl || null;
        }
      }
    }

    return null;
  }, [templates]);

  // Preload background image for every page that has one.
  // Runs whenever pagesMetadata or templates change (templates affect getBackgroundForPage).
  // Each URL is only preloaded once (tracked via preloadedUrls ref).
  useEffect(() => {
    pagesMetadata.forEach((pageMeta) => {
      const bgUrl = pageMeta.customImage || getBackgroundForPage(pageMeta);
      if (!bgUrl || preloadedUrls.current.has(bgUrl)) return;

      preloadedUrls.current.add(bgUrl);
      setPageImageLoading((prev) => ({ ...prev, [pageMeta.id]: true }));

      const img = new Image();
      img.onload = () => {
        setPageImageLoading((prev) => ({ ...prev, [pageMeta.id]: false }));
        // IPD: the page takes the template image's own shape (A3, landscape, ...).
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          const aspect = img.naturalHeight / img.naturalWidth;
          setBgAspectByUrl((prev) => (prev[bgUrl] === aspect ? prev : { ...prev, [bgUrl]: aspect }));
        }
      };
      img.onerror = () => setPageImageLoading((prev) => ({ ...prev, [pageMeta.id]: false }));
      img.src = bgUrl;
    });
  }, [pagesMetadata, getBackgroundForPage]);

  // IPD: the background a page is drawn on (same rule as the CanvasEngine prop below).
  const getPageBackgroundUrl = useCallback(
    (pageMeta, pageIndex) =>
      pageMeta?.customImage ||
      getBackgroundForPage(pageMeta) ||
      (backgroundImage && pageIndex === 0 ? backgroundImage : null),
    [getBackgroundForPage, backgroundImage]
  );

  // IPD: logical size of a page: fixed width, height from its image ratio or paper size.
  const getPageSize = useCallback(
    (pageMeta, pageIndex) => {
      const url = getPageBackgroundUrl(pageMeta, pageIndex);
      return getPageDimensions(pageMeta, url ? bgAspectByUrl[url] : null, !!url);
    },
    [getPageBackgroundUrl, bgAspectByUrl]
  );
  getPageSizeRef.current = getPageSize;

  // Fallback export method: Create a new canvas and redraw everything to avoid tainted canvas errors
  const exportCanvasWithFallback = useCallback(async (pageMeta, strokes, textElements, pageIndex = 0) => {

    // Create a new canvas at this page's own size
    const { width: pageW, height: pageH } = getPageSize(pageMeta, pageIndex);
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = pageW;
    exportCanvas.height = pageH;
    const ctx = exportCanvas.getContext('2d');

    // Draw white background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

    // Load and draw background image with CORS
    const backgroundUrl = getPageBackgroundUrl(pageMeta, pageIndex);
    if (backgroundUrl) {
      try {
        const bgImg = new Image();
        // data:/blob: form pages (Presco PNG) must not set crossOrigin — it can block load.
        const isInline =
          backgroundUrl.startsWith("data:") || backgroundUrl.startsWith("blob:");
        if (!isInline) bgImg.crossOrigin = "anonymous";
        await new Promise((resolve) => {
          bgImg.onload = resolve;
          bgImg.onerror = () => {
            console.warn('⚠️ [TabRxCanvas] Failed to load background image for fallback export, using blank background');
            resolve(); // Continue without background image
          };
          bgImg.src = backgroundUrl;
        });

        if (bgImg.complete && bgImg.naturalWidth > 0) {
          if (pageMeta?.rotated) {
            // Rotated letterhead page: the image is drawn a quarter turn clockwise.
            ctx.save();
            ctx.translate(exportCanvas.width, 0);
            ctx.rotate(Math.PI / 2);
            ctx.drawImage(bgImg, 0, 0, exportCanvas.height, exportCanvas.width);
            ctx.restore();
          } else {
            ctx.drawImage(bgImg, 0, 0, exportCanvas.width, exportCanvas.height);
          }
        }
      } catch (error) {
        console.warn('⚠️ [TabRxCanvas] Error loading background image for fallback export:', error);
      }
    }

    // Draw strokes
    const { getMidPoint } = require('./utils/geometry');
    strokes.forEach((stroke) => {
      if (stroke.points.length < 2) return;

      ctx.beginPath();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.thickness;

      if (stroke.tool === 'highlighter') {
        ctx.globalAlpha = 0.3;
        ctx.globalCompositeOperation = 'multiply';
        ctx.lineWidth = stroke.thickness * 2;
      } else {
        ctx.globalAlpha = 1.0;
        ctx.globalCompositeOperation = 'source-over';
      }

      const p0 = stroke.points[0];
      ctx.moveTo(p0.x, p0.y);

      for (let i = 1; i < stroke.points.length - 1; i++) {
        const p1 = stroke.points[i];
        const p2 = stroke.points[i + 1];
        const mid = getMidPoint(p1, p2);
        ctx.quadraticCurveTo(p1.x, p1.y, mid.x, mid.y);
      }

      const last = stroke.points[stroke.points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();

      ctx.globalAlpha = 1.0;
      ctx.globalCompositeOperation = 'source-over';
    });

    // Draw text elements
    textElements.forEach((textEl) => {
      if (!textEl.content || !textEl.content.trim()) return;

      ctx.fillStyle = textEl.color || '#000000';
      ctx.font = `${textEl.fontSize || 16}px Arial`;
      ctx.textBaseline = 'top';
      ctx.fillText(textEl.content, textEl.x, textEl.y);
    });

    // Convert to blob
    return new Promise((resolve, reject) => {
      exportCanvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Fallback canvas to Blob conversion failed'));
        }
      }, 'image/jpeg', 0.95);
    });
  }, [getPageSize, getPageBackgroundUrl]);

  // Handlers
  const handleZoomIn = () => setZoomLevel(prev => Math.min(prev + 0.1, ZOOM_CONSTRAINTS.MAX));
  const handleZoomOut = () => setZoomLevel(prev => Math.max(prev - 0.1, ZOOM_CONSTRAINTS.MIN));
  const handleResetZoom = () => setZoomLevel(1.0);

  const handleInteractionStart = useCallback(() => {
    setShowToolbarSettings(false);

    // CanvasEngine only calls onInteractionStart for pen/stylus.
    // Lock the surrounding scroll container so Android stylus drag can't scroll mid-stroke,
    // even if the event doesn't bubble up (CanvasEngine stops propagation for pen).
    const el = scrollPagesRef.current;
    if (!el) return;

    const state = scrollLockRef.current;
    if (!state.locked) {
      state.locked = true;
      state.scrollEl = el;
      state.lockedScrollTop = el.scrollTop;

      // We rely completely on preventDefault() in pointer events and touch-action: none.
      // Setting body position: fixed or modifying overflowY dynamically causes
      // severe horizontal layout shifts on Android Chrome.
      
      state.scrollHandler = () => {
        const s = scrollLockRef.current;
        if (!s.locked || !s.scrollEl) return;
        if (s.scrollEl.scrollTop !== s.lockedScrollTop) {
          s.scrollEl.scrollTop = s.lockedScrollTop;
        }
      };
      el.addEventListener('scroll', state.scrollHandler, { passive: true });
    }

    const unlock = () => {
      const s = scrollLockRef.current;
      if (!s.locked) return;
      s.locked = false;
      const targetEl = s.scrollEl || el;
      if (s.scrollHandler && targetEl) {
        targetEl.removeEventListener('scroll', s.scrollHandler);
      }
      
      s.scrollEl = null;
      s.scrollHandler = null;
      s.lockedAncestors = [];
      window.removeEventListener('pointerup', unlock, true);
      window.removeEventListener('pointercancel', unlock, true);
      window.removeEventListener('touchend', unlock, true);
      window.removeEventListener('touchcancel', unlock, true);
    };

    window.addEventListener('pointerup', unlock, true);
    window.addEventListener('pointercancel', unlock, true);
    window.addEventListener('touchend', unlock, true);
    window.addEventListener('touchcancel', unlock, true);
  }, []);

  const handleStrokeComplete = useCallback((pageId, newStroke) => {
    // Push to global undo stack (stroke-level)
    setUndoStack((prev) => [...prev, { pageId, stroke: newStroke }]);
    // Clear redo on any new draw
    setRedoStack([]);

    // Commit to state (functional update to avoid stale closure)
    setStrokesByPage((prev) => {
      const current = prev[pageId] || [];
      return { ...prev, [pageId]: [...current, newStroke] };
    });
    
    // ✅ CRITICAL: Call onContentChange OUTSIDE of setStrokesByPage
    // This prevents React warning: "Cannot update component during render"
    // Use setTimeout to defer to next tick, ensuring it's not during render phase
    if (onContentChange) {
      setTimeout(() => {
        onContentChange(true);
      }, 0);
    }
    
    // Update currentPageIndex based on pageId
    const pageIndex = pagesMetadata.findIndex(p => p.id === pageId);
    if (pageIndex !== -1) {
      setCurrentPageIndex(pageIndex);
    }
    setIsSaving(true);
    setTimeout(() => setIsSaving(false), 800);
  }, [pagesMetadata, onContentChange]);

  // IPD: erasing is undoable. An erase gesture is recorded as one undo entry holding
  // the page's strokes before and after it, so an accidental erase can be undone.
  const pendingEraseRef = useRef(null);

  const handleEraseStart = useCallback((pageId, beforeStrokes) => {
    pendingEraseRef.current = { pageId, before: beforeStrokes || [] };
  }, []);

  const handleEraseEnd = useCallback((pageId, afterStrokes) => {
    const pending = pendingEraseRef.current;
    pendingEraseRef.current = null;
    if (!pending || pending.pageId !== pageId) return;
    const after = afterStrokes || [];
    const unchanged =
      pending.before.length === after.length && pending.before.every((st, i) => st === after[i]);
    if (unchanged) return;
    setUndoStack((prev) => [...prev, { pageId, erase: { before: pending.before, after } }]);
    setRedoStack([]);
  }, []);

  // IPD: any structural change (undo/redo, pages, template) counts as unsaved work.
  const onContentChangeRef = useRef(onContentChange);
  onContentChangeRef.current = onContentChange;
  const markChanged = useCallback(() => onContentChangeRef.current?.(true), []);

  // The entry's current orientation (from its first page), for pages added later.
  const entryIsTurned = () => {
    const first = pagesMetadata[0];
    if (!first) return false;
    if (first.rotated) return true;
    return !getPageBackgroundUrl(first, 0) && normalizePageSize(first.pageSize || DEFAULT_PAGE_SIZE).orientation === 'landscape';
  };
  const newBlankPage = (id) =>
    blankPage(id, entryIsTurned() ? { ...DEFAULT_PAGE_SIZE, orientation: 'landscape' } : DEFAULT_PAGE_SIZE);

  const handleUndo = useCallback(() => {
    markChanged();
    // IMPORTANT: Use functional update so repeated clicks always see the latest stack (no stale closures)
    setUndoStack((prevUndo) => {
      if (prevUndo.length === 0) return prevUndo;

      const last = prevUndo[prevUndo.length - 1];
      if (!last?.pageId || (!last?.stroke && !last?.erase)) {
        return prevUndo.slice(0, -1);
      }

      const { pageId, stroke, erase } = last;

      // Move focus to that page so user sees the undo happen
      setCurrentPageIndex((prevIdx) => {
        const idx = pagesMetadata.findIndex((p) => p.id === pageId);
        return idx !== -1 ? idx : prevIdx;
      });

      // Remove the stroke by id, or put back what an erase removed
      setStrokesByPage((prev) => {
        if (erase) return { ...prev, [pageId]: erase.before };
        const current = prev[pageId] || [];
        return { ...prev, [pageId]: current.filter((s) => s.id !== stroke.id) };
      });

      // Force CanvasEngine to apply this shrinking update (undo) for that page
      setForceStrokesSyncByPage((prev) => ({ ...prev, [pageId]: (prev[pageId] || 0) + 1 }));

      // Push into redo stack
      setRedoStack((prevRedo) => [...prevRedo, last]);

      // Pop from undo stack
      return prevUndo.slice(0, -1);
    });
  }, [pagesMetadata, markChanged]);

  const handleRedo = useCallback(() => {
    markChanged();
    // IMPORTANT: Use functional update so repeated clicks always see the latest stack (no stale closures)
    setRedoStack((prevRedo) => {
      if (prevRedo.length === 0) return prevRedo;

      const last = prevRedo[prevRedo.length - 1];
      if (!last?.pageId || (!last?.stroke && !last?.erase)) {
        return prevRedo.slice(0, -1);
      }

      const { pageId, stroke, erase } = last;

      setCurrentPageIndex((prevIdx) => {
        const idx = pagesMetadata.findIndex((p) => p.id === pageId);
        return idx !== -1 ? idx : prevIdx;
      });

      setStrokesByPage((prev) => {
        if (erase) return { ...prev, [pageId]: erase.after };
        const current = prev[pageId] || [];
        // avoid duplicates
        if (current.some((s) => s.id === stroke.id)) return prev;
        return { ...prev, [pageId]: [...current, stroke] };
      });

      setForceStrokesSyncByPage((prev) => ({ ...prev, [pageId]: (prev[pageId] || 0) + 1 }));

      // Push into undo stack
      setUndoStack((prevUndo) => [...prevUndo, last]);

      // Pop from redo stack
      return prevRedo.slice(0, -1);
    });
  }, [pagesMetadata, markChanged]);

  const handleSave = useCallback(() => {
    if (onSave) {
      setSaveStatus('saving');
      const sessionData = {
        patientId: patient?.id || null,
        pagesMetadata, // Save page metadata
        strokesByPage, // Save all pages
        textElementsByPage, // Save all pages
        currentPageIndex,
        zoomLevel,
        panOffset,
        templateId: selectedTemplateId,
        status: 'draft'
      };

      onSave(sessionData);

      setTimeout(() => {
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus('idle'), 2000);
      }, 1000);
    }
  }, [pagesMetadata, strokesByPage, textElementsByPage, currentPageIndex, zoomLevel, panOffset, patient, selectedTemplateId, onSave]);

  const hasAnyCanvasContent = useCallback(() => {
    const hasStrokes = Object.values(strokesByPage || {}).some((arr) => (arr || []).length > 0);
    const hasText = Object.values(textElementsByPage || {}).some((arr) =>
      (arr || []).some((el) => el?.content && el.content.trim().length > 0),
    );
    return hasStrokes || hasText;
  }, [strokesByPage, textElementsByPage]);

  const applyPagesForTemplate = useCallback((templateId, template) => {
    const files = template?.uploaded_files || [];
    const pageCount = files.length || template?.pages?.length || 1;
    const newPages = Array.from({ length: pageCount }, (_, i) => {
      const file = files[i];
      const page = template?.pages?.[i];
      const url =
        file?.file_url ||
        file?.url ||
        (typeof page === "string" ? page : page?.imageUrl) ||
        null;
      return {
        id: generateId(),
        type: "template",
        templateId,
        templateImageIndex: i,
        // Pin rasterized Presco page images on the page so backgrounds show
        // even before templates state re-renders.
        ...(url ? { customImage: url } : {}),
      };
    });
    setPagesMetadata(newPages);
    const newStrokes = {};
    const newTextElements = {};
    newPages.forEach((page) => {
      newStrokes[page.id] = [];
      newTextElements[page.id] = [];
    });
    setStrokesByPage(newStrokes);
    setTextElementsByPage(newTextElements);
  }, []);

  const executeTemplateSelect = useCallback(
    async (templateId, templateOverride = null) => {
      const gen = ++applyTemplateGenRef.current;
      setSelectedTemplateId(templateId);
      // Reset to first page when template changes
      setCurrentPageIndex(0);
      // The old pages are gone, so their undo/redo history is too.
      setUndoStack([]);
      setRedoStack([]);

      if (templateId === "blank" || !templateId) {
        const newPageId = generateId();
        setPagesMetadata([blankPage(newPageId)]);
        setStrokesByPage({ [newPageId]: [] });
        setTextElementsByPage({ [newPageId]: [] });
        return "blank";
      }

      if (templateId === "standard") {
        const newPageId = generateId();
        setPagesMetadata([
          {
            id: newPageId,
            type: "template",
            templateId: "standard",
            templateImageIndex: null,
          },
        ]);
        setStrokesByPage({ [newPageId]: [] });
        setTextElementsByPage({ [newPageId]: [] });
        return "standard";
      }

      // Caller may pass a freshly loaded template (upload / list refresh) before
      // `templates` state has caught up.
      let template =
        templateOverride || templates.find((t) => t.id === templateId);
      if (!template) return null;

      // Presco: fetch PDF from fileUrl and rasterize pages onto uploaded_files.
      if (template.source === "presco" && !template.uploaded_files?.length) {
        setIsApplyingTemplate(true);
        try {
          template = await withPrescoPageImages(template);
          if (gen !== applyTemplateGenRef.current) return null;
          setTemplates((prev) =>
            prev.map((t) => (t.id === templateId ? template : t))
          );
        } catch (error) {
          console.error("[TabRxCanvas] Presco PDF pages failed", error);
          if (gen !== applyTemplateGenRef.current) return null;
          toast.error(
            error?.message || "Could not load the form PDF onto the canvas"
          );
          // Fall back to a blank page so the doctor can still write.
          const newPageId = generateId();
          setPagesMetadata([blankPage(newPageId)]);
          setStrokesByPage({ [newPageId]: [] });
          setTextElementsByPage({ [newPageId]: [] });
          setSelectedTemplateId("blank");
          return "blank";
        } finally {
          if (gen === applyTemplateGenRef.current) {
            setIsApplyingTemplate(false);
          }
        }
      }

      if (gen !== applyTemplateGenRef.current) return null;
      applyPagesForTemplate(templateId, template);
      // Keep drawer open - don't close after selection
      return templateId;
    },
    [templates, applyPagesForTemplate]
  );

  // When Write Notes opens with a preferred Presco/form template, the sidebar
  // can mark it selected while pages are still blank (sync no-ops when the
  // prop already matches state on mount). Apply the shared select path once
  // templates are loaded so Presco PDFs rasterize and letterheads get pages.
  useEffect(() => {
    if (didHydrateFromEditRef.current) return;
    if (didApplyInitialTemplateRef.current) return;
    if (!initialTemplateId) return;
    if (initialTemplateId === "blank" || initialTemplateId === "standard") {
      return;
    }
    if (selectedTemplateId !== initialTemplateId) return;

    const template = templates.find((t) => t.id === initialTemplateId);
    if (!template) return;
    // Letterheads can finish loading after the doctor started writing; never reset
    // pages that already have ink just to add the letterhead's extra pages.
    if (hasAnyCanvasContent()) return;

    const page = pagesMetadata[0];
    const hasRaster =
      (Array.isArray(template.uploaded_files) &&
        template.uploaded_files.length > 0) ||
      (Array.isArray(template.pages) && template.pages.length > 0);
    const expectedPages =
      template.uploaded_files?.length || template.pages?.length || 1;
    const alreadyOnCanvas =
      page?.type === "template" &&
      page?.templateId === initialTemplateId &&
      (page?.customImage || hasRaster) &&
      pagesMetadata.length === expectedPages &&
      // Pref sync leaves templateImageIndex null until applyPages runs.
      page?.templateImageIndex != null;

    if (alreadyOnCanvas) {
      didApplyInitialTemplateRef.current = true;
      return;
    }

    didApplyInitialTemplateRef.current = true;
    void executeTemplateSelect(initialTemplateId, template);
  }, [
    templates,
    initialTemplateId,
    pagesMetadata,
    selectedTemplateId,
    executeTemplateSelect,
    hasAnyCanvasContent,
  ]);

  const handleTemplateSelect = useCallback((templateId) => {
    // Edit mode: template switching is locked to backend template.
    if (lockTemplateSelection && lockedTemplateId && templateId !== lockedTemplateId) {
      return;
    }

    // Same id is usually a no-op; still re-apply if the canvas never got a background
    // (Presco selected on boot without rasterize).
    if (templateId === selectedTemplateId) {
      const page = pagesMetadata[currentPageIndex] || pagesMetadata[0];
      const hasBg = !!(page?.customImage || getBackgroundForPage(page));
      if (hasBg) return;
      if (hasAnyCanvasContent()) return;
      void executeTemplateSelect(templateId).then((appliedId) => {
        if (appliedId) onTemplatePick?.(appliedId);
      });
      return;
    }

    // If there is any existing content, confirm before switching (data will be cleared)
    if (hasAnyCanvasContent()) {
      setPendingTemplateId(templateId);
      setIsTemplateSwitchModalOpen(true);
      return;
    }

    void executeTemplateSelect(templateId).then((appliedId) => {
      if (appliedId) onTemplatePick?.(appliedId);
    });
  }, [
    selectedTemplateId,
    hasAnyCanvasContent,
    executeTemplateSelect,
    lockTemplateSelection,
    lockedTemplateId,
    onTemplatePick,
    pagesMetadata,
    currentPageIndex,
    getBackgroundForPage,
  ]);

  const hideTemplateSwitchModal = useCallback(() => {
    setIsTemplateSwitchModalOpen(false);
    setPendingTemplateId(null);
  }, []);

  const confirmTemplateSwitch = useCallback(() => {
    markChanged();
    if (!pendingTemplateId) return;
    const nextId = pendingTemplateId;
    hideTemplateSwitchModal();
    void executeTemplateSelect(nextId).then((appliedId) => {
      if (appliedId) onTemplatePick?.(appliedId);
    });
  }, [pendingTemplateId, executeTemplateSelect, hideTemplateSwitchModal, markChanged, onTemplatePick]);

  // IPD: the letterhead in use was deleted from the sidebar. Pages with writing keep
  // the image they were written on (copied into customImage) instead of silently
  // losing it, and no second "change letterhead" confirm is chained. Without writing
  // the canvas simply moves to a blank page.
  const handleTemplateDeleted = useCallback((templateId) => {
    if (!templateId || templateId !== selectedTemplateId) return;
    if (!hasAnyCanvasContent()) {
      void executeTemplateSelect("blank");
      return;
    }
    // The written pages changed (their letterhead is now kept as an image), so this
    // counts as unsaved work and the next save stores it.
    markChanged();
    setPagesMetadata((prev) =>
      prev.map((page) => {
        if (page.type !== 'template' || page.templateId !== templateId) return page;
        const url = page.customImage || getBackgroundForPage(page);
        return url
          ? { ...page, type: 'custom', templateId: null, customImage: url }
          : { ...blankPage(page.id) };
      })
    );
    setSelectedTemplateId(null);
  }, [selectedTemplateId, hasAnyCanvasContent, executeTemplateSelect, getBackgroundForPage, markChanged]);

  // Add new page after a specific index
  const handleAddPage = useCallback((afterIndex, pageType) => {
    markChanged();
    const newPageId = generateId();
    let newPageMeta;

    if (pageType === 'blank') {
      // A new blank page follows the entry's orientation (after Rotate).
      newPageMeta = newBlankPage(newPageId);
    } else if (pageType === 'same') {
      // Add same canvas page - copy the metadata from the page at afterIndex
      const sourcePage = pagesMetadata[afterIndex];
      if (sourcePage) {
        const isTemplatePage = sourcePage.type === 'template' && sourcePage.templateId;
        newPageMeta = {
          id: newPageId,
          type: sourcePage.type,
          templateId: sourcePage.templateId,
          templateImageIndex: sourcePage.templateImageIndex,
          // IMPORTANT: for template pages, rely on templateId + templateImageIndex only.
          // Do not copy customImage, otherwise SmartRx image snapshot gets reused.
          customImage: isTemplatePage ? null : (sourcePage.customImage || null),
          // IPD: the new page has the same size as the page it copies.
          ...(sourcePage.aspect ? { aspect: sourcePage.aspect } : {}),
          ...(sourcePage.pageSize ? { pageSize: sourcePage.pageSize } : {}),
          ...(sourcePage.rotated ? { rotated: true } : {}),
        };
      } else {
        newPageMeta = { ...newBlankPage(newPageId), customImage: null };
      }
    } else {
      return;
    }

    // Insert new page after afterIndex
    const newPages = [...pagesMetadata];
    newPages.splice(afterIndex + 1, 0, newPageMeta);
    setPagesMetadata(newPages);

    // Initialize empty strokes and textElements for the new page
    setStrokesByPage(prev => ({
      ...prev,
      [newPageId]: []
    }));
    setTextElementsByPage(prev => ({
      ...prev,
      [newPageId]: []
    }));

    // Focus on the new page
    setCurrentPageIndex(afterIndex + 1);
    setUndoStack([]);
    setRedoStack([]);
    // newBlankPage reads pagesMetadata (listed) for the entry's orientation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagesMetadata, markChanged]);

  // Show delete confirmation modal
  const handleDeletePageRef = useRef(null);
  const showDeleteModal = useCallback((pageIndex) => {
    if (pagesMetadata.length <= 1) {
      toast.warning('Cannot delete the last page');
      return;
    }
    // Nothing written on the page: nothing to lose, so no confirmation.
    const pageId = pagesMetadata[pageIndex]?.id;
    const pageHasInk =
      (strokesByPage[pageId] || []).length > 0 ||
      (textElementsByPage[pageId] || []).some((el) => el?.content && el.content.trim().length > 0);
    if (!pageHasInk) {
      markChanged();
      handleDeletePageRef.current?.(pageIndex);
      return;
    }
    setPageToDeleteIndex(pageIndex);
    setIsDeleteModalOpen(true);
  }, [pagesMetadata, strokesByPage, textElementsByPage, markChanged]);

  // Hide delete confirmation modal
  const hideDeleteModal = useCallback(() => {
    setIsDeleteModalOpen(false);
    setPageToDeleteIndex(null);
  }, []);

  // Delete a page (called after confirmation)
  const handleDeletePage = useCallback((pageIndex) => {
    if (pagesMetadata.length <= 1) {
      toast.warning('Cannot delete the last page');
      return;
    }

    const pageToDelete = pagesMetadata[pageIndex];
    if (!pageToDelete) return;

    // Remove page from metadata
    const newPages = pagesMetadata.filter((_, i) => i !== pageIndex);
    setPagesMetadata(newPages);

    // Remove strokes and textElements for deleted page
    setStrokesByPage(prev => {
      const updated = { ...prev };
      delete updated[pageToDelete.id];
      return updated;
    });
    setTextElementsByPage(prev => {
      const updated = { ...prev };
      delete updated[pageToDelete.id];
      return updated;
    });

    // Adjust currentPageIndex
    if (currentPageIndex >= newPages.length) {
      setCurrentPageIndex(newPages.length - 1);
    } else if (currentPageIndex > pageIndex) {
      // If we deleted a page before the current one, adjust index
      setCurrentPageIndex(currentPageIndex - 1);
    } else if (currentPageIndex === pageIndex) {
      // If we deleted the current page, move to previous page or stay at 0
      setCurrentPageIndex(Math.max(0, pageIndex - 1));
    }

    setUndoStack([]);
    setRedoStack([]);
    toast.success('Page deleted');
  }, [pagesMetadata, currentPageIndex]);
  handleDeletePageRef.current = handleDeletePage;

  // Confirm and delete page
  const confirmDeletePage = useCallback(() => {
    markChanged();
    if (pageToDeleteIndex !== null) {
      handleDeletePage(pageToDeleteIndex);
      hideDeleteModal();
    }
  }, [pageToDeleteIndex, handleDeletePage, hideDeleteModal, markChanged]);

  const refreshTemplates = useCallback(async () => {
    try {
      const result = await getTemplates({ formKey: uploadFormKey });
      if (result.success) {
        setTemplates(result.data || []);
      }
    } catch (error) {
      console.error('Error refreshing templates:', error);
    }
  }, [uploadFormKey]);

  const handleDrawerUploadCanvas = () => {
    setUploadCanvasDrawer(false);
  };

  // Handle canvas upload - refresh templates and auto-select new template
  const handleCanvasUploaded = useCallback(async (templateData) => {
    // Close the upload drawer first
    setUploadCanvasDrawer(false);

    // IPD: a template uploaded from this form belongs to it, so it shows in this
    // form's template list right away.
    if (templateData?.id) addTemplateToForm(templateData.id, uploadFormKey);

    // Refresh the templates list to show the newly uploaded template
    try {
      const result = await getTemplates({ formKey: uploadFormKey });
      if (result.success) {
        const updatedTemplates = result.data || [];
        setTemplates(updatedTemplates);

        // Auto-select the newly created template using the shared select path
        // (Presco PDFs must rasterize — do not only set selectedTemplateId).
        if (templateData && templateData.id) {
          const newTemplate = updatedTemplates.find(
            (t) => t.id === templateData.id
          );
          // IPD: switching to the new letterhead clears the pages, so with writing on
          // the canvas ask first (same confirm as picking it from the sidebar).
          if (newTemplate && hasAnyCanvasContent()) {
            setPendingTemplateId(templateData.id);
            setIsTemplateSwitchModalOpen(true);
            return;
          }
          if (newTemplate) {
            const appliedId = await executeTemplateSelect(
              templateData.id,
              newTemplate
            );
            if (appliedId) onTemplatePick?.(appliedId);
          }
        }
      }
    } catch (error) {
      console.error('Error refreshing templates after upload:', error);
    }
  }, [
    onTemplatePick,
    hasAnyCanvasContent,
    uploadFormKey,
    executeTemplateSelect,
  ]);

  return (
    <div className="tab-rx-canvas-page">
      {/* Template Drawer */}
      <TemplateSidebar
        visible={showTemplateDrawer}
        onClose={onToggleTemplateDrawer || (() => { })}
        selectedTemplateId={selectedTemplateId}
        onTemplateSelect={handleTemplateSelect}
        lockSelection={lockTemplateSelection}
        lockedTemplateId={lockedTemplateId}
        // No upload here: templates are added by the admin (Form Studio).
        templates={templates}
        onTemplatesUpdate={setTemplates}
        templatesLoading={isTemplatesLoading}
        templatesError={templatesError}
        onRetryTemplates={loadTemplates}
        onTemplateDeleted={handleTemplateDeleted}
        hasCanvasContent={hasAnyCanvasContent()}
        profile={profile}
      />

      <div className="canvas-wrapper-container">
        {/* Scrollable pages container - all pages stacked vertically */}
        {/* 
          Note: We add extra right padding when the template drawer is open so that 
          the canvas stays visually centered in the remaining middle section.
          This works even when TabRxCanvas is embedded inside a layout with its 
          own left sidebar, because we only adjust the internal right padding.
        */}
        {/* Small non-blocking notice while letterheads load: the header stays usable
            and the doctor can already write on the page. */}
        {(isTemplatesLoading || isApplyingTemplate) && (
          <div className="tab-rx-templates-loading" role="status">
            <LoadingIndicator
              size="sm"
              label={
                isApplyingTemplate
                  ? "Loading form pages"
                  : uploadFormKey === "progress"
                    ? "Loading templates"
                    : "Loading letterheads"
              }
            />
          </div>
        )}
        <div
          className="canvas-pages-scroll"
          ref={scrollPagesRef}
          onScroll={handlePagesScroll}
          style={{
            paddingRight: Math.max(showTemplateDrawer ? TEMPLATE_DRAWER_WIDTH : 0, rightInset)
          }}
        >
          <div className="canvas-pages-content">
            {pagesMetadata.map((pageMeta, pageIndex) => {
              const pageId = pageMeta.id;
              const pageStrokes = strokesByPage[pageId] || [];
              const pageTextElements = textElementsByPage[pageId] || [];

              const isSelected = currentPageIndex === pageIndex;
              const pageSize = getPageSize(pageMeta, pageIndex);

              return (
                <div
                  key={pageId}
                  className={`canvas-page-block ${isSelected ? 'selected' : ''}`}
                  style={{
                    width: pageSize.width * zoomLevel,
                    height: pageSize.height * zoomLevel
                  }}
                >
                  {/* Page Number Label */}
                  <div className="page-number-label">
                    Page {pageIndex + 1}
                  </div>

                  {/* Per-page background-image loading spinner */}
                  {pageImageLoading[pageId] && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: 'rgba(255, 255, 255, 0.80)',
                        zIndex: 10,
                        borderRadius: 4,
                      }}
                    >
                      <LoadingIndicator size="lg" />
                    </div>
                  )}

                  <CanvasEngine
                    ref={(canvasRef) => {
                      if (canvasRef) {
                        canvasRefsByPage.current[pageId] = canvasRef;
                      } else {
                        delete canvasRefsByPage.current[pageId];
                      }
                    }}
                    strokes={pageStrokes}
                    forceStrokesSyncToken={forceStrokesSyncByPage[pageId] || 0}
                    setStrokes={(newStrokes) => {
                      setStrokesByPage(prev => {
                        const prevStrokes = prev[pageId] || [];
                        const updated = {
                          ...prev,
                          [pageId]: newStrokes
                        };
                        // Notify parent if content changed
                        if (onContentChange) {
                          const hasContent = newStrokes.length > 0;
                          // Check if content state changed
                          const prevHasContent = prevStrokes.length > 0;
                          if (hasContent !== prevHasContent) {
                            onContentChange(hasContent);
                          } else if (hasContent) {
                            // Content exists, ensure parent knows
                            onContentChange(true);
                          }
                        }
                        return updated;
                      });
                    }}
                    textElements={pageTextElements}
                    setTextElements={(newTextElements) => {
                      setTextElementsByPage(prev => {
                        const prevTextElements = prev[pageId] || [];
                        const updated = {
                          ...prev,
                          [pageId]: newTextElements
                        };
                        // Notify parent if content changed
                        if (onContentChange) {
                          const hasContent = newTextElements.length > 0 &&
                            newTextElements.some(el => el.content && el.content.trim().length > 0);
                          const prevHasContent = prevTextElements.length > 0 &&
                            prevTextElements.some(el => el.content && el.content.trim().length > 0);
                          if (hasContent !== prevHasContent) {
                            onContentChange(hasContent);
                          } else if (hasContent) {
                            // Content exists, ensure parent knows
                            onContentChange(true);
                          }
                        }
                        return updated;
                      });
                    }}
                    onStrokeComplete={(newStroke) => handleStrokeComplete(pageId, newStroke)}
                    onEraseStart={(before) => handleEraseStart(pageId, before)}
                    onEraseEnd={(after) => handleEraseEnd(pageId, after)}
                    toolSettings={toolSettings}
                    setToolSettings={setToolSettings}
                    zoomLevel={zoomLevel}
                    setZoomLevel={setZoomLevel}
                    panOffset={{ x: 0, y: 0 }}
                    setPanOffset={() => { }}
                    onInteractionStart={handleInteractionStart}
                    onPageFocus={() => setCurrentPageIndex(pageIndex)}
                    backgroundImage={getPageBackgroundUrl(pageMeta, pageIndex)}
                    backgroundRotated={!!pageMeta.rotated}
                    pageWidth={pageSize.width}
                    pageHeight={pageSize.height}
                    embeddedInScroll={true}
                    onContentChange={onContentChange}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <Toolbar
          key={toolbarKey}
          toolSettings={toolSettings}
          setToolSettings={setToolSettings}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          showSettings={showToolbarSettings}
          setShowSettings={setShowToolbarSettings}
          zoomLevel={zoomLevel}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onFit={() => fitCanvasToScreen(true)}
          // Orientation is chosen when a template is uploaded, not on the canvas.
        />
      </div>

      {/* Upload RX Template Drawer */}
      <RxTemplateUploadDrawer
        visible={uploadCanvasDrawer}
        onClose={handleDrawerUploadCanvas}
        onSave={handleCanvasUploaded}
        source="tab-rx"
        allowAnyPaperSize
      />

      {/* Confirmations: Tesseract ConfirmDialog (same as the rest of the Tab Form flow) */}
      <TesseractThemeProvider colorScheme="light">
        <ConfirmDialog
          open={isDeleteModalOpen}
          onOpenChange={(open) => {
            if (!open) hideDeleteModal();
          }}
          size="md"
          className="tabrx-confirm"
          calloutLines={5}
          title="Delete this page?"
          callout="This action cannot be undone and everything written on this page will be lost."
          calloutTone="error"
          calloutCustomIcon={<TPLibraryIcon name="essential:danger" variant="bulk" size={24} />}
          primaryLabel="Cancel"
          onPrimary={hideDeleteModal}
          secondaryLabel="Delete page"
          secondaryVariant="outline"
          secondaryTheme="error"
          onSecondary={confirmDeletePage}
        />
        <ConfirmDialog
          open={isTemplateSwitchModalOpen}
          onOpenChange={(open) => {
            if (!open) hideTemplateSwitchModal();
          }}
          size="md"
          className="tabrx-confirm"
          calloutLines={5}
          title="Change letterhead?"
          callout="Changing the letterhead clears the current pages and everything written on them."
          calloutTone="warning"
          calloutCustomIcon={<TPLibraryIcon name="essential:danger" variant="bulk" size={24} />}
          primaryLabel="Keep current"
          onPrimary={hideTemplateSwitchModal}
          secondaryLabel="Yes, change"
          secondaryVariant="outline"
          secondaryTheme="warning"
          onSecondary={confirmTemplateSwitch}
        />
      </TesseractThemeProvider>
    </div>
  );
});

TabRxCanvas.displayName = 'TabRxCanvas';

export default TabRxCanvas;
