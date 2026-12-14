/**
 * Vitals section of the v2 Progress Notes form. Behaviour comes from useVitalsController (shared
 * with legacy Vitals.jsx). The legacy remote UnitInput (a text box with a unit suffix) is rebuilt
 * as the kit TextField with the DS InputBox `unit`: same label, unit and placeholder from the
 * section config, same value, and every change goes through handleVitalsValue(value, id), so
 * redux and the save payload get exactly what the legacy input sent (the typed string).
 * Only `enabled` vitals render, in config order. Read-only branch kept for parity (legacy shows
 * "Label: value unit" facts and hides the section when nothing is recorded).
 */
import React from "react";
import { FieldGrid, InlineFacts, TextField } from "../../../kit";
import useVitalsController from "../../../../progressNotes/useVitalsController";
import EditorSection from "./EditorSection";
import { editorSectionIcon } from "../editorIcons";

export default function VitalsSectionV2(props) {
  const { isEditable, sectionData, vitals, hasAnyVitalValue, handleVitalsValue } = useVitalsController(props);

  if (!isEditable && !hasAnyVitalValue) return null;

  const enabled = (sectionData?.children || []).filter((config) => config.enabled);
  const title = sectionData?.title || "Vitals";

  if (!isEditable) {
    const facts = enabled
      .filter((config) => vitals?.[config.id])
      .map((config) => ({
        label: config?.label || config?.title || config?.id,
        value: vitals[config.id],
        unit: config?.suffix || config?.unit,
      }));
    return (
      <EditorSection id={sectionData?.id} title={title} icon={editorSectionIcon(sectionData)}>
        <InlineFacts items={facts} />
      </EditorSection>
    );
  }

  return (
    <EditorSection id={sectionData?.id} title={title} icon={editorSectionIcon(sectionData)}>
      <FieldGrid columns={4}>
        {enabled.map((config) => (
          <TextField
            key={config.id}
            name={config.name || config.id}
            label={config.label || config.title}
            unit={config.unit}
            placeholder={config.placeholder}
            maxLength={config.maxLength}
            value={vitals?.[config.id]}
            onChange={(value) => handleVitalsValue(value, config.id)}
            inputProps={{ inputMode: "text", "data-testid": `pn-vital-${config.id}` }}
          />
        ))}
      </FieldGrid>
    </EditorSection>
  );
}
