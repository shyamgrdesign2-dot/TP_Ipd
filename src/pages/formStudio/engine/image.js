// Small image helpers: downscaled thumbnails for stored templates and object
// URLs for session previews.

// Image file -> JPEG data URL at most `maxWidth` wide. PDFs (or failures) -> null.
export const fileToThumb = (file, maxWidth = 600, quality = 0.8) =>
  new Promise((resolve) => {
    if (!file || !/^image\//.test(file.type || "")) {
      resolve(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / (img.naturalWidth || maxWidth));
        const w = Math.max(1, Math.round((img.naturalWidth || maxWidth) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || maxWidth) * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch (e) {
        resolve(null);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });

// Session previews: { name, type, url } per file. Revoke with revokePreviews.
export const toPreviews = (files = []) =>
  Array.from(files).map((f) => ({ name: f.name, type: f.type, url: URL.createObjectURL(f) }));

export const revokePreviews = (previews = []) => {
  previews.forEach((p) => {
    try {
      URL.revokeObjectURL(p.url);
    } catch (e) {
      // ignore
    }
  });
};

export const downloadJson = (fileName, data) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
