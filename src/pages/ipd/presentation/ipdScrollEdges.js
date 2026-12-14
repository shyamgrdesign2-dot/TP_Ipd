// Marks rails and tab rows whose content continues past an edge, so CSS can
// shade that edge. Same idea as hscrollEdges in the HIMS kit, limited to IPD.
const SCROLLERS = '.ipd-sidebar, aside.menu, [role="tablist"], [data-ipd-hscroll], [aria-label="Form sections"], [aria-label="Form sections"] nav';

const edgesOf = (el) => {
  const edges = [];
  const x = el.scrollWidth - el.clientWidth;
  const y = el.scrollHeight - el.clientHeight;
  const { overflowX, overflowY } = getComputedStyle(el);
  const scrolls = /auto|scroll/;
  if (x > 1 && scrolls.test(overflowX)) {
    if (el.scrollLeft > 1) edges.push("left");
    if (el.scrollLeft < x - 1) edges.push("right");
  }
  if (y > 1 && scrolls.test(overflowY) && el.scrollTop < y - 1) edges.push("down");
  return edges.join(" ");
};

const mark = (el) => {
  const edges = edgesOf(el);
  if ((el.dataset.ipdEdge || "") === edges) return;
  if (edges) el.dataset.ipdEdge = edges;
  else delete el.dataset.ipdEdge;
};

export default function installIpdScrollEdges(root) {
  if (!root) return undefined;
  let frame = 0;
  const scan = () => {
    frame = 0;
    root.querySelectorAll(SCROLLERS).forEach(mark);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(scan);
  };
  const onScroll = ({ target }) => {
    if (target?.nodeType === 1 && target.matches(SCROLLERS)) mark(target);
  };
  const observer = new MutationObserver(schedule);
  observer.observe(root, { childList: true, subtree: true });
  root.addEventListener("scroll", onScroll, true);
  window.addEventListener("resize", schedule);
  schedule();
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    root.removeEventListener("scroll", onScroll, true);
    window.removeEventListener("resize", schedule);
  };
}
