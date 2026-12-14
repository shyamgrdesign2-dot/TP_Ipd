import { useCallback, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useAssessmentDataStore } from "./useAssessmentDataStore";
import {
  applyAllVoiceDataToForm,
  applyVoiceSectionToForm,
} from "../pages/ipd/components/voiceNotes/ipdVoiceApplyUtils";

export const useIpdVoiceFormApply = ({ formType, enabled = true } = {}) => {
  const dispatch = useDispatch();
  const { addDataToStore } = useAssessmentDataStore();
  const { defaultList } = useSelector((state) => state.medicalhistory);
  const assessmentState = useSelector((state) => state.assessment);
  const prescriptionState = useSelector((state) => state.prescription);

  const mapIdsFromDefaultList = useCallback(
    (data = []) => {
      if (!Array.isArray(data) || !defaultList?.length) return data;

      const normalize = (value) => (value || "").toString().trim().toLowerCase();

      return data.map((item) => {
        let section = defaultList.find(
          (defaultItem) => normalize(defaultItem?.title) === normalize(item?.title)
        );

        if (!section && normalize(item?.title) === "others") {
          section = defaultList.find(
            (defaultItem) => normalize(defaultItem?.title) === "lifestyle"
          );
        }

        const mappedTags = Array.isArray(item?.tags)
          ? item.tags.map((tag) => {
              const matchedTag = section?.tags?.find(
                (defaultTag) => normalize(defaultTag?.title) === normalize(tag?.title)
              );
              return matchedTag?.tmmhst_id
                ? {
                    ...tag,
                    note: tag?.notes || tag?.note,
                    tmmhst_id: matchedTag.tmmhst_id,
                    enable:
                      tag?.enable === "" || tag?.enable === undefined ? "Y" : tag?.enable,
                  }
                : {
                    ...tag,
                    note: tag?.notes || tag?.note,
                    enable:
                      tag?.enable === "" || tag?.enable === undefined ? "Y" : tag?.enable,
                  };
            })
          : item?.tags;

        return section?.tmmhs_id
          ? { ...item, tmmhs_id: section.tmmhs_id, tags: mappedTags }
          : { ...item, tags: mappedTags };
      });
    },
    [defaultList]
  );

  const applyContext = useMemo(
    () => ({
      addDataToStore,
      defaultList,
      mapIdsFromDefaultList,
      assessmentState,
      prescriptionState,
    }),
    [addDataToStore, assessmentState, defaultList, mapIdsFromDefaultList, prescriptionState]
  );

  const onCopySectionToForm = useCallback(
    (section, structuredData) => {
      if (!enabled || !formType || !structuredData) return;
      applyVoiceSectionToForm(section, structuredData, formType, dispatch, applyContext);
    },
    [applyContext, dispatch, enabled, formType]
  );

  const onCopyToForm = useCallback(
    (structuredData) => {
      if (!enabled || !formType || !structuredData) return;
      applyAllVoiceDataToForm(structuredData, formType, dispatch, applyContext);
    },
    [applyContext, dispatch, enabled, formType]
  );

  return {
    onCopyToForm,
    onCopySectionToForm,
  };
};

export default useIpdVoiceFormApply;
