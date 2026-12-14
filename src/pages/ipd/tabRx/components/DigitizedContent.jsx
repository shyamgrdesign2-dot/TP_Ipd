import React from "react";
import { defaultIcons } from "../../../../assets/images/assessmentIcons/index";
import { imageSrcOf } from "../utils/digitizedDisplay";
import {
  humanize,
  isPrimitive,
  slateToText,
  isOptionCoded,
  optionCodedText,
  isEmptyValue,
  formatPrimitive,
  isDataImage,
  visibleEntries,
  formatField,
  fieldLabel,
  sectionTitle,
  describeItem,
  unwrap,
} from "./digitizedContentHelpers";


// Read-only render of digitized values. Every section is a row like the typed
// cards: a generic icon, a title, then "Label: value | Label: value".

export { humanize, isEmptyValue };


const SignatureImage = ({ src, alt = "Signature" }) => (
  <img className="tabrx-dg-sign" src={src} alt={alt} />
);


const InlineRow = ({ obj, meta }) => {
  const entries = visibleEntries(obj);
  return (
    <p className="tabrx-dg-inline">
      {entries.map(([k, v], i) => {
        const image = imageSrcOf(v);
        return (
          <React.Fragment key={k}>
            {i > 0 && <span className="tabrx-dg-sep"> | </span>}
            <strong>{fieldLabel(k, meta)}:</strong>{" "}
            {image ? (
              <SignatureImage src={image} alt={fieldLabel(k, meta)} />
            ) : (
              formatField(k, v, obj, meta)
            )}
          </React.Fragment>
        );
      })}
    </p>
  );
};

const GENERIC_ICON = defaultIcons.othersPc;

const SectionHead = ({ title }) =>
  title ? (
    <div className="tabrx-dg-section-head">
      <img className="tabrx-dg-section-icon" src={GENERIC_ICON} alt="" />
      <div className="tabrx-dg-section-title">{title}</div>
    </div>
  ) : null;

const ListValue = ({ items, depth, meta }) => (
  <ul className="tabrx-dg-list">
    {items
      .filter((item) => !isEmptyValue(item))
      .map((item, idx) => {
        const { name, rest, nested = [] } = describeItem(item);
        return (
          <li key={idx}>
            {name && <strong>{name}</strong>}
            {rest.length > 0 && (
              <span className="tabrx-dg-meta">
                {name ? " " : ""}
                {rest
                  .map(([k, v]) =>
                    isDataImage(v) ? "" : `${fieldLabel(k, meta)}: ${formatPrimitive(v, k)}`
                  )
                  .filter(Boolean)
                  .join(" | ")}
                {rest
                  .filter(([, v]) => isDataImage(v))
                  .map(([k, v]) => (
                    <SignatureImage key={k} src={imageSrcOf(v)} alt={fieldLabel(k, meta)} />
                  ))}
              </span>
            )}
            {nested.map(([k, v]) => (
              <Value key={k} fieldKey={k} label={fieldLabel(k, meta)} value={v} depth={depth + 1} meta={meta} />
            ))}
          </li>
        );
      })}
  </ul>
);

const Value = ({ label, value, depth = 0, meta, fieldKey }) => {
  if (isEmptyValue(value)) return null;

  const slate = slateToText(value);
  const image = imageSrcOf(value);
  if (image && typeof value === "string") {
    return (
      <div className={`tabrx-dg-field depth-${depth}`}>
        {label && <div className="tabrx-dg-label">{label}</div>}
        <SignatureImage src={image} alt={label || "Signature"} />
      </div>
    );
  }
  if (slate !== null || isPrimitive(value) || isOptionCoded(value)) {
    const text =
      slate !== null
        ? slate
        : isOptionCoded(value)
        ? optionCodedText(value)
        : formatPrimitive(value, fieldKey);
    if (isOptionCoded(value) && label) {
      return (
        <p className={`tabrx-dg-inline depth-${depth}`}>
          <strong>{label}:</strong> {text}
        </p>
      );
    }
    return (
      <div className={`tabrx-dg-field depth-${depth}`}>
        {label && <div className="tabrx-dg-label">{label}</div>}
        <p className="tabrx-dg-text">{text}</p>
      </div>
    );
  }

  if (Array.isArray(value)) {
    return (
      <div className={`tabrx-dg-field depth-${depth}`}>
        {label && <div className="tabrx-dg-label">{label}</div>}
        <ListValue items={value} depth={depth} meta={meta} />
      </div>
    );
  }

  const entries = visibleEntries(value);
  const allPrimitive = entries.every(([, v]) => isPrimitive(v));
  if (allPrimitive) {
    return (
      <div className={`tabrx-dg-field depth-${depth}`}>
        {label && <div className="tabrx-dg-label">{label}</div>}
        <InlineRow obj={value} meta={meta} />
      </div>
    );
  }

  return (
    <div className={`tabrx-dg-group depth-${depth}`}>
      <SectionHead title={label} />
      {entries.map(([k, v]) => (
        <Value key={k} fieldKey={k} label={fieldLabel(k, meta)} value={v} depth={depth + 1} meta={meta} />
      ))}
    </div>
  );
};


const DigitizedContent = ({ data, meta = null }) => {
  const root = unwrap(data);
  const sections = visibleEntries(root);
  if (!sections.length) {
    return (
      <p className="tabrx-dg-empty">
        The AI could not find any clinical fields in this handwriting.
      </p>
    );
  }
  return (
    <div className="tabrx-dg">
      {sections.map(([key, value]) => (
        <section key={key} className="tabrx-dg-section">
          <SectionHead title={sectionTitle(key, value, meta)} />
          <div className="tabrx-dg-section-body">
            <Value value={value} depth={1} meta={meta} />
          </div>
        </section>
      ))}
    </div>
  );
};

export default DigitizedContent;
