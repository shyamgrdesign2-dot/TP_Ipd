/**
 * ScopeRoot: wrap EVERY v2 surface (preview body, editor page, drawer body) in exactly one.
 *
 * - data-ipd-v2="<surface>" marks the subtree (tests, QA and CSS scoping use it).
 * - Loads Inter (body) and Mulish (heading) from presentation/fonts under private family names
 *   and points --tesseract-font-body / --tesseract-font-heading at them for the subtree.
 * - Sets the type scale and spacing custom properties (--v2-*) every kit part reads.
 * - Neutralises the legacy global `body span/div/... { Poppins; #454551 !important }` rule for
 *   unclassed elements (see ScopeRoot.module.css for the authoring rule on classed ones).
 *
 * Props
 *   surface   string   required, e.g. "progress-preview"; becomes data-ipd-v2
 *   as        string   element type, default "div"
 *   fill      boolean  flex column at 100% height (editor pages, drawer bodies)
 *   className string   extra class on the root
 *   ...rest            data-* / aria-* / role pass through
 *
 * @example
 *   <ScopeRoot surface="progress-preview">...</ScopeRoot>
 */
import React from "react";
import styles from "./ScopeRoot.module.css";

export const scopeRootClassName = styles.root;

export default function ScopeRoot({ surface, as: Tag = "div", fill = false, className, children, ...rest }) {
  return (
    <Tag
      className={[styles.root, className].filter(Boolean).join(" ")}
      data-ipd-v2={surface || "surface"}
      data-fill={fill || undefined}
      {...rest}
    >
      {children}
    </Tag>
  );
}
