/**
 * Encodes a face-auth qrUrl into a scannable image.
 */
import { useEffect, useState } from "react";
import QRCode from "qrcode";

export default function NhcxQrCode({ text, size = 220 }) {
  const [image, setImage] = useState({ text: "", src: "" });

  useEffect(() => {
    if (!text) return undefined;
    let alive = true;
    QRCode.toDataURL(text, { width: size, margin: 1, errorCorrectionLevel: "M" })
      .then((url) => {
        if (alive) setImage({ text, src: url });
      })
      .catch(() => {
        if (alive) setImage({ text, src: "" });
      });
    return () => {
      alive = false;
    };
  }, [text, size]);

  const src = image.text === text ? image.src : "";
  if (!src) return null;
  return <img src={src} width={size} height={size} alt="Scan this QR with the sandbox ABHA app" />;
}
