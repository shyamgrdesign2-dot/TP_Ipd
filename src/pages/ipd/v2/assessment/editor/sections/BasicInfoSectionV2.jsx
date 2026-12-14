/**
 * Basic Info section (v2). Behaviour: useBasicInfoController (shared with the legacy BasicInfo.jsx).
 * Legacy: CollapsibleWrapper (collapsible while editable, open) > children in config order:
 *   topInformant          remote UnitInput (free text) -> setTopInformant(text)
 *   presentingComplaints  ChiefComplaint (rich text: templates, Voice AI, OPD autofill, erase)
 *   historyPresentIllness HistoryOfPresentIllness (rich text)
 *   currentMedications    CurrentMedications (MedicationsBox / mobile MedicationBoxIpd)
 *   investigations        LabResults (lab table + "Add Lab Results" drawer + OPD autofill)
 *   pastMedicalHistory    PastMedicalHistory (list + drawer + Voice AI + OPD autofill)
 *   gynecHistory          GynecHistory (list + drawer + OPD autofill)
 *   obstetricHistory      ObstetricHistory (summary + drawer + OPD autofill)
 * v2: EditorSection > parts in the same order with dashed dividers. The Informant is a kit
 * TextField dispatching the same action with the typed string (UnitInput handed
 * e.target.value). Every other child is a clinical sub-editor whose behaviour (remote rich text,
 * medicine search, lab parameter drawer, history drawers, OPD autofill, Voice AI) cannot be
 * rebuilt without behaviour risk, so it renders unchanged inside a RemoteEditorFrame (bridges,
 * listed in ../legacyBridges.md). Each keeps its own header: the section has several sub-editors.
 */
import React from "react";
import { FieldGrid, TextField } from "../../../kit";
import { setTopInformant } from "../../../../../../redux/ipd/assessmentsFormSlice";
import { isEmptyRichText } from "../../../../../../utils/utils";
import useBasicInfoController from "../../../../assessmentForm/useBasicInfoController";
import ChiefComplaint from "../../../../assessmentForm/ChiefComplaint";
import HistoryOfPresentIllness from "../../../../assessmentForm/HistoryOfPresentIllness";
import CurrentMedications from "../../../../assessmentForm/CurrentMedications";
import LabResults from "../../../../assessmentForm/LabResults";
import PastMedicalHistory from "../../../../assessmentForm/PastMedicalHistory";
import GynecHistory from "../../../../assessmentForm/GynecHistory";
import ObstetricHistory from "../../../../assessmentForm/ObstetricHistory";
import EditorSection, { RemoteEditorFrame, SectionParts } from "./EditorSection";
import { editorSectionIcon } from "../editorIcons";

export default function BasicInfoSectionV2(props) {
  const {
    isEditable,
    sectionData,
    patientDetails,
    chiefComplaint,
    historyOfPresentIllness,
    labResults,
    gynecHistoryData,
    dispatch,
    medicationData,
    obstetricDetails,
    pregnancyHistory,
    medicalHistoryData,
    topInformant,
  } = useBasicInfoController(props);

  const renderTopInformant = (data) => {
    if (!isEditable && !topInformant) return null;
    return (
      <FieldGrid key={data.id} columns={2}>
        <TextField
          name={data.id}
          label={data.title}
          placeholder="Enter"
          value={topInformant}
          readOnly={!isEditable}
          onChange={(value) => {
            dispatch(setTopInformant(value));
          }}
          inputProps={{ inputMode: "text", "data-testid": "aa-top-informant" }}
        />
      </FieldGrid>
    );
  };

  const bridge = (item, node) => (
    <RemoteEditorFrame key={item.id} kind={item.id}>
      {node}
    </RemoteEditorFrame>
  );

  const renderChild = (item) => {
    switch (item?.id) {
      case "topInformant":
        return renderTopInformant(item);
      case "presentingComplaints":
        return bridge(item, <ChiefComplaint {...props} sectionData={item} patientDetails={patientDetails} />);
      case "historyPresentIllness":
        return bridge(item, <HistoryOfPresentIllness {...props} sectionData={item} />);
      case "currentMedications":
        return bridge(item, <CurrentMedications {...props} sectionData={item} />);
      case "investigations":
        return bridge(item, <LabResults {...props} sectionData={item} />);
      case "pastMedicalHistory":
        return bridge(item, <PastMedicalHistory {...props} sectionData={item} />);
      case "gynecHistory":
        return bridge(item, <GynecHistory {...props} sectionData={item} />);
      case "obstetricHistory":
        return bridge(item, <ObstetricHistory {...props} sectionData={item} />);
      default:
        return null;
    }
  };

  const isGynecHistoryDataExists = gynecHistoryData && Object.keys(gynecHistoryData).length;
  if (
    !isEditable &&
    !topInformant &&
    isEmptyRichText(chiefComplaint) &&
    isEmptyRichText(historyOfPresentIllness) &&
    !medicationData?.length &&
    !labResults?.length &&
    !medicalHistoryData?.length &&
    !isGynecHistoryDataExists &&
    !Object.keys(obstetricDetails)?.length &&
    !pregnancyHistory?.length
  )
    return null;

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={editorSectionIcon(sectionData)} collapsible={Boolean(isEditable)}>
      <SectionParts>{(sectionData?.children || []).map(renderChild)}</SectionParts>
    </EditorSection>
  );
}
