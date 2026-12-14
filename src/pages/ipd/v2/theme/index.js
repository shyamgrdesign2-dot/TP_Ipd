/**
 * IPD v2 theme entry: imports the global theme stylesheet and starts the v2 font downloads at app
 * start, so v2 screens paint in Inter / Mulish instead of flashing the fallback font.
 */
import "./ipdV2Theme.css";

const FACES = ['400 14px "IPD V2 Inter"', '500 14px "IPD V2 Inter"', '600 14px "IPD V2 Inter"', '600 16px "IPD V2 Mulish"'];

if (typeof document !== "undefined" && document.fonts && typeof document.fonts.load === "function") {
  FACES.forEach((face) => {
    document.fonts.load(face).catch(() => {});
  });
}
