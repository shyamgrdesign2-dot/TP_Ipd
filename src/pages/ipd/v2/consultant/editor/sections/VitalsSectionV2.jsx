/**
 * Vitals section of the v2 Consultant Notes form. Behaviour comes from useVitalsController (shared
 * with legacy Vitals.jsx). The legacy remote UnitInput (a text box with a unit suffix) is rebuilt
 * as the kit TextField on the DS InputBox `unit`: same label, unit, placeholder and maxLength from
 * the section config, same value from redux, and every change goes through
 * handleVitalsValue(value, id), so redux and the save payload get exactly what the legacy input
 * sent (the typed string). Only `enabled` vitals render, in config order. Legacy had no read-only
 * branch and no vitals autofill button (it ignored its onAutofill prop): neither does v2.
 */
import React from "react";
import { FieldGrid, TextField } from "../../../kit";
import useVitalsController from "../../../../consultantNotes/useVitalsController";
import EditorSection from "./EditorSection";
import { editorSectionIcon } from "../editorIcons";

export default function VitalsSectionV2(props) {
  const { sectionData, vitals, handleVitalsValue } = useVitalsController(props);
  const enabled = (sectionData?.children || []).filter((config) => config.enabled);

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title || "Vitals"} icon={editorSectionIcon(sectionData)}>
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
            inputProps={{ inputMode: "text", "data-testid": `cn-vital-${config.id}` }}
          />
        ))}
      </FieldGrid>
    </EditorSection>
  );
}
