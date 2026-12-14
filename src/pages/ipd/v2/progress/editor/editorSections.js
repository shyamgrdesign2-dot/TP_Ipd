/**
 * Section list and section navigation for the v2 Progress Notes editor.
 *
 * visibleSections(items): the sections the legacy remote LayoutWithMenu shows for `items`
 * (modelData). Its contract, as recorded from pm-storybook-ui in
 * presentation/IpdFormLayout.jsx: a section shows when `enabled !== false` and it either has no
 * children or at least one enabled child; disabled children are dropped. Same rule here, so a
 * section the doctor hid in "Customise Your Form" stays hidden in v2.
 *
 * useSectionNav(ids): active section (scroll spy) + goTo(id) that scrolls the section under the
 * sticky editor header. Presentation only; no form state.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export function visibleSections(items) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => {
      if (!item) return false;
      const enabled = item.enabled !== false;
      const kids = Array.isArray(item.children) ? item.children.filter((c) => c?.enabled !== false) : [];
      return enabled && (!item.children?.length || kids.length > 0);
    })
    .map((item) => ({
      ...item,
      children: Array.isArray(item.children) ? item.children.filter((c) => c?.enabled !== false) : item.children,
    }));
}

export const sectionAnchorId = (id) => `pn-v2-section-${id}`;

const prefersReducedMotion = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useSectionNav(ids) {
  const key = ids.join("|");
  const [activeId, setActiveId] = useState(ids[0] || "");
  const lockRef = useRef(0);

  useEffect(() => {
    setActiveId((current) => (ids.includes(current) ? current : ids[0] || ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.IntersectionObserver !== "function") return undefined;
    const observer = new window.IntersectionObserver(
      (entries) => {
        if (Date.now() < lockRef.current) return;
        const hits = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => ({ id: entry.target.getAttribute("data-pn-section"), top: entry.boundingClientRect.top }))
          .sort((a, b) => a.top - b.top);
        if (hits[0]?.id) setActiveId(hits[0].id);
      },
      { root: null, rootMargin: "0px 0px -60% 0px", threshold: 0 },
    );
    ids.forEach((id) => {
      const node = document.getElementById(sectionAnchorId(id));
      if (node) observer.observe(node);
    });
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const goTo = useCallback((id) => {
    const node = typeof document !== "undefined" ? document.getElementById(sectionAnchorId(id)) : null;
    setActiveId(id);
    if (!node) return;
    lockRef.current = Date.now() + 800;
    if (typeof node.scrollIntoView === "function") {
      node.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    }
  }, []);

  return useMemo(() => ({ activeId, goTo }), [activeId, goTo]);
}
