import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { installDictationShortcut, isDictationField } from "./dictation-shortcut";
import { createLiveDictation } from "./live-dictation";
import toast from "../components/tabRxToast";
import "./holdToDictate.scss";

// Hold-Ctrl dictation needs a hardware keyboard. A fine pointer (desktop) implies
// one; on touch devices (iPad with a stylus) assume none until a key is pressed.
const guessKeyboard = () => {
  try {
    return !window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(pointer: fine)").matches;
  } catch (e) {
    return true;
  }
};

export const useHasKeyboard = () => {
  const [hasKeyboard, setHasKeyboard] = useState(guessKeyboard);
  useEffect(() => {
    if (hasKeyboard) return undefined;
    const onKey = () => setHasKeyboard(true);
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [hasKeyboard]);
  return hasKeyboard;
};

// Hold Ctrl in a free-text box to dictate (the Rx pad's "normal dictate"): the
// browser's speech-to-text types straight into the focused field while the key is
// held; release to keep the text, Esc to discard it. Scoped to free-text boxes
// (textareas) inside `scopeRef`.
const HoldToDictate = ({ scopeRef }) => {
  const [status, setStatus] = useState("idle"); // idle | armed | recording
  const statusRef = useRef("idle");
  const sessionRef = useRef(null);

  const set = (next) => {
    statusRef.current = next;
    setStatus(next);
    window.dispatchEvent(new CustomEvent("tp-quickdict-state", { detail: { status: next } }));
  };

  useEffect(() => {
    const inScope = (field) =>
      !!field && field.matches?.("textarea") && !!scopeRef.current?.contains(field) && isDictationField(field);

    const uninstall = installDictationShortcut({
      getStatus: () => statusRef.current,
      canStart: () => inScope(document.activeElement),
      prepare: () => set("armed"),
      start: (_source, field) => {
        const cursor = {
          element: field,
          selectionStart: field.selectionStart,
          selectionEnd: field.selectionEnd,
        };
        // Keep a space between existing text and what is dictated.
        const before = field.value.slice(0, cursor.selectionStart);
        cursor.prefix = before && !/\s$/.test(before) ? " " : "";
        const live = createLiveDictation(cursor, {
          onUnavailable: () => {
            toast.error("Dictation is unavailable here. Check microphone access, or type your notes.");
            sessionRef.current = null;
            set("idle");
          },
        });
        sessionRef.current = live;
        set("recording");
        live.start();
      },
      submit: () => {
        sessionRef.current?.stop();
        sessionRef.current = null;
        set("idle");
      },
      cancel: () => {
        sessionRef.current?.cancel();
        sessionRef.current = null;
        set("idle");
      },
    });
    return () => {
      uninstall();
      sessionRef.current?.cancel();
      sessionRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (status === "idle") return null;
  return createPortal(
    <div className="tabrx-dictate" role="status" aria-live="polite">
      <div className="qd-hold-signal">
        <div className="qd-hold-main">
          {status === "recording" ? (
            <div className="qd-wave" aria-hidden="true">
              {Array.from({ length: 9 }).map((_, i) => (
                <span key={i} className="qd-wave-bar" />
              ))}
            </div>
          ) : (
            <span className="qd-processing-spinner" aria-hidden="true" />
          )}
        </div>
        <span className="qd-hold-divider" aria-hidden="true" />
        <div className="qd-hold-status-row">
          {status === "recording" ? (
            <span className="qd-listening-label">
              Listening
              <span className="qd-listening-dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            </span>
          ) : (
            <span className="qd-hold-instruction">Keep holding Ctrl…</span>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default HoldToDictate;
