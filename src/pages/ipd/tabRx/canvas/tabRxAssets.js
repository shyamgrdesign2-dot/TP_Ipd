// Same CDN icons the OPD Tab Rx uses on prod (src/assets.js there). This branch
// predates that asset map, so only the keys the canvas needs are mirrored here.
const BASE_URL = "https://pmdoctorportal.tatvacare.in/tp-assets/assets";

export const ASSETS = {
  images: {
    alerticon: `${BASE_URL}/images/alertIcon.svg`,
    deleteGenRx: `${BASE_URL}/images/delete-gen-rx.svg`,
    luPen: `${BASE_URL}/images/lu-pen.svg`,
    luHighlighter: `${BASE_URL}/images/lu-highlighter.svg`,
    luEraser: `${BASE_URL}/images/lu-eraser.svg`,
    luUndo: `${BASE_URL}/images/lu-undo.svg`,
    luRedo: `${BASE_URL}/images/lu-redo.svg`,
    luPlus: `${BASE_URL}/images/lu-plus.svg`,
    luMinus: `${BASE_URL}/images/lu-minus.svg`,
    closeBlack: `${BASE_URL}/images/close-black.svg`,
    close: `${BASE_URL}/images/close.svg`,
    eyePreview: `${BASE_URL}/images/eye-preview.svg`,
    documentDownload: `${BASE_URL}/images/document-download.svg`,
    documentEdit: `${BASE_URL}/images/document-edit.svg`,
    trash: `${BASE_URL}/images/trash.svg`,
    notesMultiple: `${BASE_URL}/images/notes-multiple.svg`,
  },
};
