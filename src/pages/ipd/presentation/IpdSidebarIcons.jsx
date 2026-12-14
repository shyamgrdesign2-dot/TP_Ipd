import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { TPIcon } from "@dhspl-tatvacare/tesseract-ui";
import { ipdSectionIcon } from "./ipdSectionIcons";

// Federated layouts own navigation state and expose no icon render slot.
// Mount only the visual glyph beside their image; keep every button/callback intact.
export default function IpdSidebarIcons({ hostRef }) {
  const [icons, setIcons] = useState([]);
  useEffect(() => {
    const root = hostRef.current;
    if (!root) return;
    const mounts = new Map();
    let stopped = false;
    const sync = () => {
      if (stopped) return;
      mounts.forEach((mount, img) => {
        if (!root.contains(img)) { mount.remove(); mounts.delete(img); }
      });
      const entries = [];
      root.querySelectorAll("aside.menu .pd-menu-item, [data-ipd-clinical-form='editable'] .patient-details-menu .menu-pill").forEach((button) => {
        const img = button.querySelector("img.pd-menu-icon, img.menu-pill-icon");
        if (!img) return;
        let mount = mounts.get(img);
        if (!mount) {
          mount = document.createElement("span");
          mount.className = "ipd-tesseract-nav-icon";
          mount.setAttribute("aria-hidden", "true");
          img.before(mount);
          mounts.set(img, mount);
        } else if (mount.parentElement !== img.parentElement) {
          img.before(mount);
        }
        const label = button.querySelector(".menu-label, .menu-pill-text")?.textContent || "";
        entries.push({ mount, name: ipdSectionIcon(label), active: button.classList.contains("active") });
      });
      root.querySelectorAll(".patient-details-header .back-btn img, .lm-patient-details-header .back-btn img").forEach((img) => {
        let mount = mounts.get(img);
        if (!mount) {
          mount = document.createElement("span");
          mount.className = "ipd-tesseract-back-icon";
          mount.setAttribute("aria-hidden", "true");
          img.before(mount);
          mounts.set(img, mount);
        }
        entries.push({ mount, name: "chevron-down", active: false, back: true });
      });
      root.querySelectorAll("[data-ipd-clinical-form='editable'] .cw__toggle").forEach((button) => {
        const img = button.querySelector("img");
        if (!img) return;
        let mount = mounts.get(img);
        if (!mount) {
          mount = document.createElement("span");
          mount.className = "ipd-tesseract-accordion-icon";
          mount.setAttribute("aria-hidden", "true");
          img.before(mount);
          mounts.set(img, mount);
        }
        entries.push({ mount, name: "chevron-down", active: false, accordion: true, expanded: button.getAttribute("aria-expanded") === "true" });
      });
      setIcons((previous) => previous.length === entries.length && entries.every((e, i) => e.mount === previous[i].mount && e.name === previous[i].name && e.active === previous[i].active && e.expanded === previous[i].expanded) ? previous : entries);
    };
    const observer = new MutationObserver(sync);
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "aria-expanded"] });
    sync();
    return () => { stopped = true; observer.disconnect(); mounts.forEach((mount) => mount.remove()); };
  }, [hostRef]);
  return icons.map(({ mount, name, active, back, accordion, expanded }, i) => createPortal(<TPIcon name={name} variant={active ? "bulk" : "linear"} size={accordion ? 16 : 20} style={back ? { transform: "rotate(90deg)" } : accordion ? { transform: expanded ? "rotate(180deg)" : "none" } : undefined} />, mount, i));
}
