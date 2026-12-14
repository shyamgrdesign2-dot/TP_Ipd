# Admission Assessment preview (assessment-preview) legacy bridges

Imports from `src/pages/ipd/v2/assessment/preview/**` that resolve outside v2 (SPEC.md 1, rule 5).
Same table format as `src/pages/ipd/v2/kit/legacyBridges.md`.

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/pages/ipd/assessmentForm/useAssessmentsFormController` | a | TypedAssessmentPreviewV2.jsx | shared behaviour of AssessmentsForm (moved verbatim by assessment-editor): the read mount effects, hasAnyData gate, customization order, custom-module renderer |
| `src/pages/ipd/assessmentForm/useAssessmentWriteViewController` | a | AssessmentWriteViewV2.jsx | shared behaviour of AssessmentWriteView (moved verbatim): written entry list, digitize / edit navigation, 24 hour window |
| `src/pages/ipd/assessmentForm/useBasicInfoController` | a | AssessmentSectionsV2.jsx | BasicInfo selectors (moved verbatim by assessment-editor) |
| `src/pages/ipd/assessmentForm/usePhysicalExaminationController` | a | AssessmentSectionsV2.jsx | PhysicalExamination selectors and examination-present check |
| `src/pages/ipd/assessmentForm/useFunctionalAssessmentController` | a | AssessmentSectionsV2.jsx | FunctionalAssessment selectors and its fetchFilters mount effect |
| `src/pages/ipd/assessmentForm/useTreatmentPlanController` | a | AssessmentSectionsV2.jsx | TreatmentPlan selectors |
| `src/pages/ipd/assessmentForm/useNoteSectionController` | a | AssessmentSectionsV2.jsx | NoteSection selectors |
| `src/pages/ipd/tabRx/components/AssessmentDigitalPreviewHelpers` | a | AssessmentDigitalPreviewV2.jsx | digitized assessment data step (toTypedBody + assessmentDigitalSections), moved verbatim from AssessmentDigitalPreview.jsx |
| `src/pages/ipd/tabRx/services/prescoToProgressNote` | b | AssessmentDigitalPreviewV2.jsx | toTypedBody, read-only: the raw saved rows (medications, labs) behind a flattened line, so v2 can show them in the Rx / result format (presentation only) |
| `src/pages/ipd/tabRx/components/TabRxEntryCard` | c | AssessmentWriteViewV2.jsx | handwritten page viewer + Written / Digital switch + floating toolbar + digitize / edit of a written entry; rebuilding it risks the canvas and digitize flows (owner: handwritten) |
| `src/pages/ipd/tabRx/components/VersionChoiceMenu` | b | AssessmentWriteViewV2.jsx | versionChoicesFor: the Written / Digital print choices legacy passed to TabRxEntryCard |
| `src/pages/ipd/components/ToolbarActions/ToolbarActions` | c | AssessmentWriteViewV2.jsx | the floating glass toolbar AssessmentWriteView rendered under the typed fallback; never rebuilt (hard rule 3) |
| `src/utils/utils` | b | AssessmentSectionsV2.jsx, assessmentPreviewModel.js | isEmptyRichText (legacy emptiness rule), medication / date formatters, isZydus (FilledByCards nursing rule) |
| `src/utils/constants` | b | assessmentPreviewModel.js | EXTRA_OPTIONS (medication duration labels, as MedicationReadonlyTable) |
| `src/redux/diagnosisSlice` | b | AssessmentSectionsV2.jsx | getDiagnosisTemplates / getFrequentlySearchedDiagnosis: the DiagnosisPickerTable mount effect the legacy read-only diagnosis list ran |
| `src/pages/vaccination/useAccess` | b | AssessmentSectionsV2.jsx | isGynaecHistoryAccessable: the gate IPDMedicalHistoryList applied to its Menstrual Details block |
| `src/pages/ipd/assessmentForm/usePreviewAdmissionAssessmentController` | a | print/PreviewAdmissionAssessmentV2.jsx | shared behaviour of the print preview page (moved verbatim): PDF build with PDFGenerator, print, download, Configure Print Setting navigation, back |

Package renderers (not repo paths, listed for review): `react-pdf` `Document` / `Page` in
print/PreviewAdmissionAssessmentV2.jsx (category c, PDF document preview: the same renderer and
props legacy used, so the printed pages are identical).
