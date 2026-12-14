/**
 * SurfaceContext: "dark" inside the PageHero banner, so CTAs rendered there use the DS Button's
 * dark surface (the white banner CTA of the IPD home pages, owner 07-Dec-2026). "light" elsewhere.
 */
import { createContext, useContext } from "react";

export const SurfaceContext = createContext("light");
export const useSurface = () => useContext(SurfaceContext);
