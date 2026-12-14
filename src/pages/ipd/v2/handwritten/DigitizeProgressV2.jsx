/**
 * DigitizeProgressV2: the "reading the handwriting" state of the review page (v2). Same four
 * step texts and the same pacing as the legacy GenRXLoaders in its isSnapRx mode (a step every
 * 2 seconds, the first jump skips to step 3, then holds on the last step).
 */
import React, { useEffect, useState } from "react";
import { LoadingIndicator, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { HW_ICONS } from "./handwrittenIcons";
import styles from "./TabRxReviewV2.module.css";

export const STEP_MS = 2000;

export default function DigitizeProgressV2({ isProcessing, stepTexts = [] }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!isProcessing) return undefined;
    setStep(0);
    const timer = setInterval(() => {
      setStep((prev) => (prev < 3 ? (prev === 0 ? prev + 2 : prev + 1) : prev));
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [isProcessing]);

  return (
    <div className={styles.progress} data-v2-review="digitizing">
      <LoadingIndicator size="lg" label={stepTexts[step] || "Loading"} />
      <ol className={styles.steps}>
        {stepTexts.map((text, index) => (
          <li key={text} className={styles.step} data-state={index < step ? "done" : index === step ? "active" : "todo"}>
            <TPLibraryIcon
              name={index < step ? HW_ICONS.save : HW_ICONS.digitize}
              variant={index === step ? "bulk" : "linear"}
              size={16}
            />
            <span>{text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
