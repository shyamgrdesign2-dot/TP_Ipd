/**
 * Vitals part of Physical Examination (v2). Behaviour: useVitalsController (shared with the
 * legacy Vitals.jsx, also used by Discharge Summary and Progress Notes).
 * Legacy editable: one remote UnitInput per ENABLED vital in config order, label = config.title
 * (UnitInput shows `title`; `{...config}` spread it), unit, placeholder; onChange handed the
 * typed string to handleVitalsValue(value, id). v2: kit TextField with the DS InputBox unit,
 * same label / unit / placeholder / value, same handler and argument, so redux and the save
 * payload receive exactly the same string.
 * Legacy read-only: "Label: value unit" facts with thin separators, hidden when nothing is
 * recorded. v2: InlineFacts (kept for parity; the editor route is always editable).
 */
import React from "react";
import { FieldGrid, InlineFacts, TextField } from "../../../kit";
import useVitalsController from "../../../../assessmentForm/useVitalsController";
import { PartHeading } from "./EditorSection";

export default function VitalsPartV2(props) {
  const { isEditable, sectionData, vitalsData, hasAnyVitalValue, handleVitalsValue } = useVitalsController(props);

  if (!isEditable && !hasAnyVitalValue) return null;

  const title = sectionData?.title;

  if (!isEditable) {
    const facts = (sectionData?.children || [])
      .filter((config) => vitalsData?.[config.id] && config.enabled)
      .map((config) => ({
        label: config?.label || config?.title || config?.id,
        value: vitalsData[config.id],
        unit: config?.suffix || config?.unit,
      }));
    return (
      <div data-testid={sectionData?.id}>
        <PartHeading>{title}</PartHeading>
        <InlineFacts items={facts} />
      </div>
    );
  }

  return (
    <div data-testid={sectionData?.id}>
      <PartHeading>{title}</PartHeading>
      <FieldGrid columns={4}>
        {(sectionData?.children || [])
          .filter((config) => config.enabled)
          .map((config) => (
            <TextField
              key={config.id}
              name={config.name || config.id}
              label={config.title ?? config.label}
              unit={config.unit}
              placeholder={config.placeholder ?? "Enter"}
              value={vitalsData?.[config.id]}
              onChange={(value) => handleVitalsValue(value, config.id)}
              inputProps={{ inputMode: "text", "data-testid": `aa-vital-${config.id}` }}
            />
          ))}
      </FieldGrid>
    </div>
  );
}
