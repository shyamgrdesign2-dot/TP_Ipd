export const GENX_MEDICATION_FIELD_DECISIONS = [
  {
    source: "itemId",
    target: "genx_item_id, tmm_id",
    decision: "Use as the GenX item identifier and local row identity.",
  },
  {
    source: "itemCode",
    target: "genx_item_code",
    decision: "Preserve for order payload mapping once backend contract is known.",
  },
  {
    source: "itemName",
    target: "tmm_medicine_name",
    decision: "Use exact selected GenX item name in the medication row.",
  },
  {
    source: "itemGenericProfile.genericName",
    target: "tmm_generic",
    decision: "Use when available; otherwise keep blank.",
  },
  {
    source: "itemGenericProfile.drugClass",
    target: "genx_drug_class",
    decision: "Preserve as metadata only.",
  },
  {
    source: "itemGenericProfile.* formulary/restriction flags",
    target: "genx_generic_profile",
    decision: "Preserve original profile for future payload work.",
  },
  {
    source: "Not provided by GenX search",
    target: "dose, unit, frequency, timing, duration",
    decision: "Default to blank/zero editable fields; do not invent clinical defaults.",
  },
];

export const convertGenxMedicationItem = (item = {}, uniqueId = "") => {
  const genericProfile = item?.itemGenericProfile || {};
  const medicineName = item?.itemName || "";

  return {
    is_genx_medicine: true,
    genx_item_id: item?.itemId || 0,
    genx_item_code: item?.itemCode || "",
    genx_item_name: medicineName,
    genx_item_type_code: item?.itemType?.lookupCode || "",
    genx_item_type_name: item?.itemType?.lookupName || "",
    genx_drug_class: genericProfile?.drugClass || "",
    genx_generic_profile: genericProfile || null,
    tmm_id: item?.itemId || 0,
    tmm_medicine_name: medicineName,
    tmm_generic: genericProfile?.genericName || "",
    tmm_type: 0,
    tmm_dosage: "",
    tmm_dosage_unit_name: "",
    tmm_unit: 0,
    tmm_unit_name: "",
    tmu_id: 0,
    tmm_freq_type: 0,
    tmm_freq_type_name: "",
    tmf_block: 0,
    tmf_block_val: "",
    tcm_tmm_freq_morning: 0,
    tcm_tmm_freq_afternoon: 0,
    tcm_tmm_freq_evening: 0,
    tcm_tmm_freq_night: 0,
    tmm_time: 0,
    tmm_time_name: "",
    tmm_days: "",
    tmm_duration_type: "",
    tmm_days_duration_type: "",
    tmm_remarks: "",
    display_qty: "",
    medicineUnit: [],
    unique_id: uniqueId,
  };
};

export const convertGenxMedicationSearchResults = (items = [], createUniqueId) => {
  if (!Array.isArray(items)) return [];

  return items
    .slice(0, 10)
    .map((item) =>
      convertGenxMedicationItem(
        item,
        typeof createUniqueId === "function" ? createUniqueId() : ""
      )
    );
};

export const getGenxMedicationOrderDebugRows = (medications = []) => {
  if (!Array.isArray(medications)) return [];

  return medications
    .filter((medication) => medication?.genx_item_id || medication?.is_genx_medicine)
    .map((medication) => ({
      itemName: medication?.genx_item_name || medication?.tmm_medicine_name || "",
      itemId: medication?.genx_item_id || medication?.tmm_id || "",
    }));
};

export const normalizeGenxMedicationForOrder = (medications = []) => {
  if (!Array.isArray(medications)) return [];

  return medications.map((medication) => {
    if (!medication?.genx_item_id) return medication;

    const { genx_item_id, ...rest } = medication;
    return {
      ...rest,
      itemId: rest.itemId || genx_item_id,
    };
  });
};

export const GENX_INVESTIGATION_FIELD_DECISIONS = [
  {
    source: "serviceMasterId",
    target: "genx_service_master_id",
    decision: "Use as the GenX service identifier and preserve for order payload mapping.",
  },
  {
    source: "serviceCode",
    target: "service_code, genx_service_code",
    decision: "Use existing service_code field and preserve explicit GenX service code.",
  },
  {
    source: "serviceName",
    target: "investigation_name",
    decision: "Use exact selected GenX service name in the lab investigation row.",
  },
  {
    source: "serviceShortName",
    target: "genx_service_short_name",
    decision: "Preserve as metadata only.",
  },
  {
    source: "serviceType/serviceClassification",
    target: "genx_service_type_*, genx_service_classification_*",
    decision: "Preserve lookup metadata for future order payload decisions.",
  },
  {
    source: "Not provided by GenX search",
    target: "note",
    decision: "Default to blank editable note.",
  },
];

export const convertGenxInvestigationService = (service = {}, uniqueId = "") => {
  const serviceName = service?.serviceName || "";

  return {
    is_genx_investigation: true,
    genx_service_master_id: service?.serviceMasterId || 0,
    genx_service_code: service?.serviceCode || "",
    genx_service_name: serviceName,
    genx_service_short_name: service?.serviceShortName || "",
    genx_service_type_code: service?.serviceType?.lookupCode || "",
    genx_service_type_name: service?.serviceType?.lookupName || "",
    genx_service_classification_code:
      service?.serviceClassification?.lookupCode || "",
    genx_service_classification_name:
      service?.serviceClassification?.lookupName || "",
    genx_service_raw: service || null,
    investigation_name: serviceName,
    service_code: service?.serviceCode || "",
    note: "",
    unique_id: uniqueId,
  };
};

export const convertGenxInvestigationSearchResults = (
  services = [],
  createUniqueId
) => {
  if (!Array.isArray(services)) return [];

  return services
    .slice(0, 10)
    .map((service) =>
      convertGenxInvestigationService(
        service,
        typeof createUniqueId === "function" ? createUniqueId() : ""
      )
    );
};

export const getGenxInvestigationOrderDebugRows = (investigations = []) => {
  if (!Array.isArray(investigations)) return [];

  return investigations
    .filter(
      (investigation) =>
        investigation?.genx_service_master_id ||
        investigation?.is_genx_investigation
    )
    .map((investigation) => ({
      serviceName:
        investigation?.genx_service_name ||
        investigation?.investigation_name ||
        investigation?.name ||
        "",
      serviceMasterId:
        investigation?.genx_service_master_id ||
        investigation?.service_master_id ||
        "",
      serviceCode:
        investigation?.genx_service_code ||
        investigation?.service_code ||
        "",
    }));
};

export const normalizeGenxInvestigationForOrder = (investigations = []) => {
  if (!Array.isArray(investigations)) return [];

  return investigations
    .map(
      (investigation) =>
        investigation?.genx_service_master_id ||
        investigation?.serviceMasterId ||
        investigation?.service_master_id
    )
    .filter((serviceMasterId) => serviceMasterId !== undefined && serviceMasterId !== null && serviceMasterId !== "")
    .map(String);
};

const getMedicationDuration = (medication = {}) => {
  if (medication?.tmm_days_duration_type) return medication.tmm_days_duration_type;
  if (medication?.duration) return medication.duration;
  if (medication?.tmm_days && medication?.tmm_duration_type) {
    return `${medication.tmm_days} ${medication.tmm_duration_type}`;
  }
  return "";
};

export const normalizeGenxMedicationForCpoeOrder = (medications = []) => {
  if (!Array.isArray(medications)) return [];

  return medications
    .map((medication) => {
      const itemId =
        medication?.genx_item_id ||
        medication?.tmm_id ||
        medication?.itemId;
      const frequencyId =
        medication?.genx_frequency_id ||
        medication?.tmm_freq_type ||
        medication?.frequencyId;
      const normalizedFrequencyId =
        frequencyId !== undefined &&
        frequencyId !== null &&
        String(frequencyId) !== "0"
          ? String(frequencyId)
          : "";

      return {
        itemId: itemId !== undefined && itemId !== null ? String(itemId) : "",
        frequencyId: normalizedFrequencyId,
        duration: getMedicationDuration(medication),
        notes: medication?.notes || medication?.tmm_remarks || "",
      };
    })
    .filter((medication) => medication.itemId);
};

export const normalizeGenxInvestigationForCpoeOrder = (investigations = []) => {
  if (!Array.isArray(investigations)) return [];

  return investigations
    .map((investigation) => {
      const serviceId =
        investigation?.serviceId ||
        investigation?.genx_service_master_id ||
        investigation?.serviceMasterId ||
        investigation?.service_master_id;
      const recurringEnabled = Boolean(investigation?.isRecurringService);
      const intervalValue = investigation?.recurringIntervalValue;
      const normalizedIntervalValue =
        intervalValue !== undefined &&
        intervalValue !== null &&
        String(intervalValue).trim() !== ""
          ? Number(intervalValue)
          : "";
      const intervalUnit = investigation?.recurringIntervalUnit;
      const normalizedIntervalUnit =
        intervalUnit !== undefined &&
        intervalUnit !== null &&
        String(intervalUnit).trim() !== ""
          ? Number(intervalUnit)
          : "";

      return {
        serviceId:
          serviceId !== undefined && serviceId !== null ? String(serviceId) : "",
        notes: investigation?.notes || investigation?.note || "",
        recurring: recurringEnabled
          ? {
              enabled: true,
              intervalValue: Number.isNaN(normalizedIntervalValue)
                ? intervalValue
                : normalizedIntervalValue,
              intervalUnit: Number.isNaN(normalizedIntervalUnit)
                ? intervalUnit
                : normalizedIntervalUnit,
              duration: investigation?.recurringDuration || "",
            }
          : {
              enabled: false,
            },
      };
    })
    .filter((investigation) => investigation.serviceId);
};
