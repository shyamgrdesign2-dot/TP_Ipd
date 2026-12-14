/**
 * useSectionNav(ids): the section menu of the v2 Discharge Summary editor (legacy: the remote
 * LayoutWithMenu rail of section pills with scroll spy). Returns the active section id and
 * goTo(id), which scrolls the section under the sticky editor header. Presentation only.
 * Same approach as the assessment-editor and progress-editor navs (candidate for the kit: promote_to_kit).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export const sectionAnchorId = (id) => `ds-v2-section-${id}`;

const prefersReducedMotion = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function useSectionNav(ids) {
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
          .map((entry) => ({ id: entry.target.getAttribute("data-ds-section"), top: entry.boundingClientRect.top }))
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
