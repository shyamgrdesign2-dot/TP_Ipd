import { useEffect, useRef, useState } from "react";
import { Button, TPIcon, Tooltip } from "@dhspl-tatvacare/tesseract-ui";
import { TableField } from "./RepeatingFields.jsx";

/**
 * Diagram field (ported from Form Studio).
 * Portal digitize does not crop template pages here — show value.image when
 * present, otherwise marks table only (no IndexedDB template crop).
 *
 * Value: { marks: [{ [columnId]: text }], image?: dataUrl, drawing?: dataUrl }
 */

function DrawLayer({ drawing, onChange, readOnly }) {
  const canvasRef = useRef(null);
  const drawingNow = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height } = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1d4ed8";
    ctx.clearRect(0, 0, width, height);
    if (drawing) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, width, height);
      img.src = drawing;
    }
  }, [drawing]);

  const at = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  return (
    <canvas
      ref={canvasRef}
      className="fs-diagram__draw"
      style={{ pointerEvents: readOnly ? "none" : "auto" }}
      onPointerDown={(e) => {
        e.stopPropagation();
        canvasRef.current.setPointerCapture(e.pointerId);
        drawingNow.current = true;
        const ctx = canvasRef.current.getContext("2d");
        ctx.beginPath();
        ctx.moveTo(...at(e));
      }}
      onPointerMove={(e) => {
        if (!drawingNow.current) return;
        const ctx = canvasRef.current.getContext("2d");
        ctx.lineTo(...at(e));
        ctx.stroke();
      }}
      onPointerUp={() => {
        if (!drawingNow.current) return;
        drawingNow.current = false;
        onChange(canvasRef.current.toDataURL("image/png"));
      }}
    />
  );
}

export function DiagramField({ field, value, onChange, readOnly }) {
  const v = value && typeof value === "object" ? value : {};
  const [loadedSrc, setLoadedSrc] = useState(null);
  const src = v.image || null;
  const set = (patch) => onChange({ marks: [], ...v, ...patch });

  return (
    <div className="fs-diagram">
      {field.text && <span className="fs-field__help">{field.text}</span>}
      <div className="fs-diagram__stage">
        {src ? (
          <div className="fs-diagram__canvas">
            <img
              src={src}
              alt={field.label}
              draggable={false}
              onLoad={() => setLoadedSrc(src)}
            />
            {loadedSrc === src && (
              <DrawLayer
                key={src}
                drawing={v.drawing}
                readOnly={readOnly}
                onChange={(drawing) => set({ drawing })}
              />
            )}
          </div>
        ) : (
          <span className="fs-field__help">
            The drawing is not available for this form. Record findings in the
            table.
          </span>
        )}
        <div className="fs-diagram__tools">
          {v.drawing && !readOnly && (
            <Tooltip content="Clear your marks">
              <Button
                size="sm"
                variant="ghost"
                theme="neutral"
                icon={<TPIcon name="eraser" size={18} />}
                aria-label="Clear your marks"
                onClick={() => set({ drawing: "" })}
              />
            </Tooltip>
          )}
        </div>
      </div>
      <TableField
        field={{ ...field, rows: 2 }}
        value={v.marks}
        readOnly={readOnly}
        onChange={(marks) => set({ marks })}
      />
    </div>
  );
}

export default DiagramField;
