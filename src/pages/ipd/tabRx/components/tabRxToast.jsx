import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { TesseractThemeProvider, Toast } from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import "./tabRxToast.scss";

// Tesseract dark toasts for the Tab Form screens, with the same call shape as
// antd `message`: toast.success("Saved"), toast.error("..."), toast.info(...),
// toast.warning(...). One host is mounted on <body> on first use.

const DURATION = 3200;
let listeners = [];
let items = [];
let seq = 0;
let mounted = false;

const emit = () => listeners.forEach((l) => l(items));

const LEAVE_MS = 200;

// Slide out first, then drop from the list.
const remove = (id) => {
  if (!items.some((t) => t.id === id && !t.leaving)) return;
  items = items.map((t) => (t.id === id ? { ...t, leaving: true } : t));
  emit();
  setTimeout(() => {
    items = items.filter((t) => t.id !== id);
    emit();
  }, LEAVE_MS);
};

const ToastHost = () => {
  const [list, setList] = useState(items);
  useEffect(() => {
    listeners.push(setList);
    return () => {
      listeners = listeners.filter((l) => l !== setList);
    };
  }, []);
  return (
    <TesseractThemeProvider colorScheme="light">
      <div className="tabrx-toasts" role="status" aria-live="polite">
        {list.map((t) => (
          <Toast
            key={t.id}
            status={t.status}
            surface="dark"
            className={t.leaving ? "is-leaving" : ""}
            title={t.text}
            lineClamp={3}
            dismissible
            onDismiss={() => remove(t.id)}
          />
        ))}
      </div>
    </TesseractThemeProvider>
  );
};

const ensureHost = () => {
  if (mounted || typeof document === "undefined") return;
  mounted = true;
  const el = document.createElement("div");
  el.className = "tabrx-toast-root";
  document.body.appendChild(el);
  createRoot(el).render(<ToastHost />);
};

const show = (status) => (text, duration = DURATION) => {
  ensureHost();
  const id = ++seq;
  // Keep at most three on screen; newest at the top, sliding in from above.
  items = [{ id, status, text }, ...items].slice(0, 3);
  emit();
  // `duration` in seconds (antd message style) or ms.
  const ms = typeof duration === "number" && duration > 0 ? (duration < 60 ? duration * 1000 : duration) : DURATION;
  setTimeout(() => remove(id), ms);
};

export const toast = {
  success: show("success"),
  error: show("error"),
  info: show("info"),
  warning: show("warning"),
};

export default toast;
