import React from "react";
import styles from "../NeoCaptures.module.scss";

const CDN = "https://pmdoctorportal.tatvacare.in/tp-icons/rounded";
const ARROW_ICON = "https://pmdoctorportal.tatvacare.in/tp-icons/straight/bulk/arrow/arrow-right22.svg";

function CdnIcon({ path, size = 14 }) {
  return (
    <span
      aria-hidden
      style={{
        display: "inline-block",
        width: size,
        height: size,
        flexShrink: 0,
        backgroundColor: "currentcolor",
        mask: `url("${CDN}/${path}") center/contain no-repeat`,
        WebkitMask: `url("${CDN}/${path}") center/contain no-repeat`,
      }}
    />
  );
}

function formatDateLabel(createdAt) {
  if (!createdAt) return null;
  const d = new Date(createdAt);
  if (isNaN(d)) return null;
  const day = d.getDate();
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${day} ${months[d.getMonth()]}`;
}

function CaptureCard({ capture, onOpen }) {
  const isAssigned = capture.patientUniqueId > 0;
  const needsReview = !!capture.review;
  const dateLabel = formatDateLabel(capture.createdAt);

  return (
    <article
      className={`${styles.card} ${isAssigned && !needsReview ? styles.cardAssigned : ""}`}
      onClick={() => onOpen?.(capture)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen?.(capture); } }}
    >
      <div className={styles.cardSheen} aria-hidden />

      {/* Row 1: Content block with title + status chip */}
      <div className={styles.cardContent}>
        <div className={styles.cardTitleRow}>
          <h3 className={styles.cardTitle}>{capture.title}</h3>
          <span className={styles.statusChip} data-tone={needsReview ? "warning" : "success"}>
            {needsReview ? "Need Review" : "Assigned"}
          </span>
          <span
            aria-hidden
            className={styles.cardArrow}
            style={{
              display: "inline-block",
              width: 18,
              height: 18,
              flexShrink: 0,
              marginLeft: "auto",
              backgroundColor: "var(--tesseract-fg-tertiary, #94a3b8)",
              mask: `url("${ARROW_ICON}") center/contain no-repeat`,
              WebkitMask: `url("${ARROW_ICON}") center/contain no-repeat`,
            }}
          />
        </div>
        <p className={styles.cardSnippet}>{capture.snippet}</p>
      </div>

      {/* Row 2: Tags */}
      <div className={styles.cardTags}>
        <span
          className={styles.tag}
          data-tone={isAssigned && !needsReview ? "success" : "warning"}
        >
          <CdnIcon path="bulk/users/user.svg" size={14} />
          <span className={styles.tagLabel}>{capture.patient}</span>
          {isAssigned && !needsReview ? (
            <CdnIcon path="bulk/essential/verify.svg" size={12} />
          ) : (
            <CdnIcon path="bulk/essential/danger.svg" size={12} />
          )}
        </span>

        {capture.bed && (
          <span className={styles.tag} data-tone="neutral">
            <CdnIcon path="bulk/medical/hospital-bed.svg" size={14} />
            <span className={styles.tagLabel}>
              {capture.bed.includes("·") ? (
                <>
                  {capture.bed.split("·")[0].trim()}
                  <span className={styles.tagDivider}>|</span>
                  {capture.bed.split("·")[1].trim()}
                </>
              ) : capture.bed}
            </span>
          </span>
        )}

        {capture.age && (
          <span className={styles.tag} data-tone="neutral">
            <CdnIcon path="bulk/christmas/cake2.svg" size={14} />
            <span className={styles.tagLabel}>{capture.age}</span>
          </span>
        )}

        <span className={styles.tag} data-tone="neutral">
          <CdnIcon path="bulk/time/calendar.svg" size={14} />
          <span className={styles.tagLabel}>
            {dateLabel || capture.time}{dateLabel ? ` (${capture.time})` : ""}
          </span>
        </span>

        {capture.duration && (
          <span className={styles.tag} data-tone="neutral">
            <CdnIcon path="bulk/video-audio-image/microphone.svg" size={14} />
            <span className={styles.tagLabel}>{capture.duration}</span>
          </span>
        )}

      </div>
    </article>
  );
}

export default CaptureCard;
