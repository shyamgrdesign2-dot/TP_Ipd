import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from 'react';
import { Sidebar, Header, Button, TPIcon } from "@dhspl-tatvacare/tesseract-ui";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { ipdSectionIcon } from "./ipdSectionIcons";
import styles from "./IpdFormLayout.module.scss";

// Behavioral contract adapted from pm-storybook-ui LayoutWithMenu; all render
// callbacks and clinical editors remain owned by the calling form.
function EditableFormLayout({
  items = [],
  renderSection,
  onRequestClose,
  sectionMinHeight = 0,
  showCustomise = true,
  onCustomiseClick = () => {},
  renderBottomSection = () => {},
  renderHeaderSection = () => {},
  showAutoFill = false,
  autoFillTitle = '',
  onAutoFill = () => {},
  title = '',
  mainCta = {
    title: 'Save Admission Assessment',
    handler: () => {},
  },
  renderTopSection = () => {},
  onMenuItemClick = () => {},
  isAuxPanelOpen = false,
  auxPanel = null,
}) {
  const headerRef = useRef(null);
  const sidebarRef = useRef(null);
  const contentRef = useRef(null);
  const focusFrameRef = useRef(0);
  const [headerOffset, setHeaderOffset] = useState(52);
  useEffect(() => {
    const node = headerRef.current;
    if (!node) return;
    const measure = () => setHeaderOffset(node.getBoundingClientRect().height);
    const observer = new ResizeObserver(measure);
    observer.observe(node); measure();
    return () => observer.disconnect();
  }, []);
  const revealFocus = useCallback(() => {
    cancelAnimationFrame(focusFrameRef.current);
    focusFrameRef.current = requestAnimationFrame(() => {
      const node = document.activeElement;
      if (!contentRef.current?.contains(node)) return;

      const viewport = window.visualViewport;
      // Pinch-zoom users control the visible area themselves.
      if (viewport && viewport.scale > 1.01) return;
      const visibleTop = viewport?.offsetTop ?? 0;
      const visibleBottom = visibleTop + (viewport?.height ?? window.innerHeight);
      const headerBottom = headerRef.current?.getBoundingClientRect().bottom ?? 0;
      const railBottom = window.matchMedia('(max-width: 640px)').matches
        ? sidebarRef.current?.getBoundingClientRect().bottom ?? 0
        : 0;
      const top = Math.max(visibleTop, headerBottom, railBottom) + 8;
      const bottom = visibleBottom - 8;
      if (bottom <= top) return;

      const bounds = node.getBoundingClientRect();
      // Align the start of a tall editor. Trying to reveal both edges would
      // scroll it back underneath the sticky header.
      let delta = 0;
      if (bounds.top < top || bounds.top >= bottom) {
        delta = bounds.top - top;
      } else if (bounds.height <= bottom - top && bounds.bottom > bottom) {
        delta = bounds.bottom - bottom;
      }
      if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: "instant" });
    });
  }, []);
  useEffect(() => {
    // On iPad the keyboard can shrink the visual viewport after focus, with
    // window.innerHeight still reporting the full layout viewport.
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", revealFocus);
    return () => {
      viewport?.removeEventListener("resize", revealFocus);
      cancelAnimationFrame(focusFrameRef.current);
    };
  }, [revealFocus]);
  // Sections without their own chevron fold here. Fields stay mounted.
  const [folded, setFolded] = useState({});
  const toggleFold = id => setFolded(prev => ({ ...prev, [id]: !prev[id] }));
  const saveAll = event => {
    setFolded({});
    mainCta.handler?.(event);
  };
  const [mainItems, setMainItems] = useState([]);
  const [menu, setMenu] = useState([]);

  useEffect(() => {
    const filtered = items
      .filter(item => {
        const enabled = item.enabled !== false;
        const kids = Array.isArray(item.children)
          ? item.children.filter(c => c.enabled !== false)
          : [];
        return enabled && (!item.children?.length || kids.length > 0);
      })
      .map(item => ({
        ...item,
        children: Array.isArray(item.children)
          ? item.children.filter(c => c.enabled !== false)
          : item.children,
      }));
    setMainItems(filtered);
  }, [items]);

  useEffect(() => {
    const next = mainItems.map(({ children, ...rest }) => rest);
    setMenu(next);
  }, [mainItems]);

  const idsKey = useMemo(() => menu.map(m => m.id).join('|'), [menu]);

  const sectionRefs = useMemo(() => {
    const map = new Map();
    menu.forEach(m => map.set(m.id, React.createRef()));
    return map;
  }, [idsKey]);

  const sentinelRefs = useMemo(() => {
    const map = new Map();
    menu.forEach(m => map.set(m.id, React.createRef()));
    return map;
  }, [idsKey]);

  const activeIdRef = useRef('');
  const [activeId, setActiveId] = useState('');

  useEffect(() => {
    if (!menu.length) return;
    const first = menu[0]?.id ?? '';
    activeIdRef.current = first;
    setActiveId(first);
  }, [idsKey, menu.length]);

  const ioLock = useRef({
    active: false,
    rafId: 0,
    timeoutId: 0,
    targetY: 0,
    lastY: 0,
    stillFrames: 0,
  });

  const releaseIOLock = () => {
    if (ioLock.current.rafId) cancelAnimationFrame(ioLock.current.rafId);
    if (ioLock.current.timeoutId) clearTimeout(ioLock.current.timeoutId);
    ioLock.current.active = false;
    ioLock.current.rafId = 0;
    ioLock.current.timeoutId = 0;
    ioLock.current.stillFrames = 0;
  };

  const beginIOLockUntilScrollSettles = (targetY, maxMs = 1200) => {
    releaseIOLock();
    ioLock.current.active = true;
    ioLock.current.targetY = targetY;
    ioLock.current.lastY =
      window.scrollY || document.documentElement.scrollTop || 0;

    const tick = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const nearTarget = Math.abs(y - targetY) <= 2;
      const still = Math.abs(y - ioLock.current.lastY) <= 1;

      ioLock.current.stillFrames = still ? ioLock.current.stillFrames + 1 : 0;
      ioLock.current.lastY = y;

      if (nearTarget && ioLock.current.stillFrames >= 2) {
        releaseIOLock();
        return;
      }
      ioLock.current.rafId = requestAnimationFrame(tick);
    };

    ioLock.current.rafId = requestAnimationFrame(tick);
    ioLock.current.timeoutId = setTimeout(releaseIOLock, maxMs);
  };

  useEffect(() => {
    const cancel = () => releaseIOLock();
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('touchstart', cancel, { passive: true });
    window.addEventListener('keydown', cancel);
    return () => {
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('touchstart', cancel);
      window.removeEventListener('keydown', cancel);
      releaseIOLock();
    };
  }, []);

  const scrollToSection = useCallback(
    id => {
      const node = sectionRefs.get(id)?.current;
      if (!node) return;

      const pageTop =
        window.pageYOffset || document.documentElement.scrollTop || 0;
      const rectTop = node.getBoundingClientRect().top;
      const railHeight = window.matchMedia('(max-width: 640px)').matches
        ? sidebarRef.current?.getBoundingClientRect().height ?? 0
        : 0;
      const scrollingElement = document.scrollingElement;
      const maxScroll = Math.max((scrollingElement?.scrollHeight ?? 0) - window.innerHeight, 0);
      const target = Math.min(Math.max(pageTop + rectTop - headerOffset - railHeight, 0), maxScroll);

      activeIdRef.current = id;
      setActiveId(id);

      beginIOLockUntilScrollSettles(target);

      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: target, behavior: reduceMotion ? 'instant' : 'smooth' });
    },
    [headerOffset, idsKey]
  );

  const handleMenuClick = id => {
    if (!id) return;
    if (folded[id]) toggleFold(id);
    if (id === activeIdRef.current) return;
    scrollToSection(id);
    onMenuItemClick?.(id);
  };

  useEffect(() => {
    if (!menu.length) return;

    const opts = {
      root: null,

      rootMargin: `0px 0px -60% 0px`,
      threshold: 0,
    };

    const observer = new IntersectionObserver(entries => {
      if (ioLock.current.active) return;
      const candidates = entries
        .filter(e => e.isIntersecting)
        .map(e => ({
          id: e.target.getAttribute('data-section-id'),
          top: e.boundingClientRect?.top ?? 0,
        }));

      if (!candidates.length) return;

      const best =
        candidates.filter(c => c.top >= 0).sort((a, b) => a.top - b.top)[0] ||
        candidates.sort((a, b) => b.top - a.top)[0];

      if (!best || best.id === activeIdRef.current) return;

      activeIdRef.current = best.id;
      setActiveId(best.id);
    }, opts);

    menu.forEach(m => {
      const el = sentinelRefs.get(m.id)?.current;
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [idsKey, menu, sentinelRefs]);

  return (
    <div className={`patient-details-menu-container ${styles.shell}`} style={{ "--ipd-form-header-height": `${headerOffset}px` }}>
      <div ref={headerRef} className={styles.header}>
        <Header height={52} leading={<><Button className={styles.back} variant="ghost" theme="neutral" size="sm" aria-label="Back" onClick={onRequestClose} icon={<TPIcon name="chevron-down" size={20} style={{ transform: "rotate(90deg)" }} />} /><span className={styles.title}>{title}</span></>}
          trailing={<div className={styles.actions}>
            {showAutoFill && <Button size="sm" variant="outline" theme="neutral" onClick={onAutoFill} title={autoFillTitle || "Autofill"}><span className={styles.autofillLabel}>{autoFillTitle || "Autofill"}</span></Button>}
            {showCustomise && <Button size="sm" variant="ghost" theme="neutral" onClick={onCustomiseClick} icon={<TPIcon name="settings:setting" size={18} />}>Customise</Button>}
            <Button size="sm" variant="solid" theme="primary" onClick={saveAll} disabled={mainCta.disabled}>{mainCta.title}</Button>
          </div>}
        />
      </div>
      <div className={styles.body}>
        <Sidebar ref={sidebarRef} className={styles.sidebar} items={menu.map(item => ({ id: item.id, label: item.title, icon: ipdSectionIcon(item.id, item.title) }))}
          activeId={activeId} onSelect={handleMenuClick} collapsed showCollapseToggle={false} collapsedWidth={80} aria-label="Form sections" />
        <main ref={contentRef} className={`${styles.content} ${isAuxPanelOpen ? styles.withAux : ""}`} onFocusCapture={revealFocus}>
          <div className={styles.editors}>
            {renderHeaderSection?.()}
            <div className="sections">
              {renderTopSection?.()}
              {menu.map(item => <section id={item.id} key={item.id} ref={sectionRefs.get(item.id)} className="patient-section" data-folded={folded[item.id] ? "" : undefined} style={{ minHeight: folded[item.id] ? 0 : sectionMinHeight }}>
                <span ref={sentinelRefs.get(item.id)} data-section-id={item.id} aria-hidden />
                <div
                  id={`ipd-section-body-${item.id}`}
                  data-ipd-section-body
                  ref={node => { node?.toggleAttribute("inert", Boolean(folded[item.id])); }}
                >
                  {renderSection?.(mainItems.find(section => section.id === item.id))}
                </div>
                <Button className={styles.fold} variant="ghost" theme="neutral" size="sm" aria-expanded={!folded[item.id]} aria-controls={`ipd-section-body-${item.id}`}
                  aria-label={`${folded[item.id] ? "Expand" : "Collapse"} ${item.title}`} onClick={() => toggleFold(item.id)}
                  icon={<TPIcon name="chevron-down" size={16} style={{ transform: folded[item.id] ? "none" : "rotate(180deg)" }} />} />
              </section>)}
              {renderBottomSection?.()}
            </div>
          </div>
          {isAuxPanelOpen && auxPanel && <aside className={styles.aux} role="complementary" aria-label="Context panel">{auxPanel}</aside>}
        </main>
      </div>
    </div>
  );
}

const ReadOnlyLayout = createRemoteComponent("LayoutWithMenu");
export default function IpdFormLayout({ editable = true, ...props }) {
  return editable ? <EditableFormLayout {...props} /> : <ReadOnlyLayout {...props} />;
}
