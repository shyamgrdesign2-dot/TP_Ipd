import React from "react";

/**
 * Inline close (×) icon.
 *
 * The icomoon `icon-Cross` glyph is declared with `font-display: block`, which
 * gives the font a ~3s invisible block period. Until it resolves the button is
 * present but paints nothing, so the close control appears intermittently —
 * most visibly inside the Kea receptionist iframe, where the portal is a cold
 * load every time. An inline SVG has no font dependency and always renders.
 */
const CloseIcon = ({ size = 20, className = "", ...rest }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    focusable="false"
    {...rest}
  >
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

export default CloseIcon;
