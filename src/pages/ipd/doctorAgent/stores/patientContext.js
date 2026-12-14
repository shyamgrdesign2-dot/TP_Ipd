import { create } from "zustand";

const usePatientContext = create((set) => ({
  patientId: null,
  admissionId: null,
  admissionNo: null,
  patientName: "",
  bed: "",
  ward: "",
  uhid: "",
  gender: "",
  age: "",
  consultant: "",
  diagnosis: "",
  admissionDate: null,
  activeFormId: null,
  copyTrigger: 0,

  setActiveFormId: (id) => set({ activeFormId: id }),
  bumpCopyTrigger: () => set((s) => ({ copyTrigger: s.copyTrigger + 1 })),

  setPatient: (data) =>
    set({
      patientId: data.patientId || null,
      admissionId: data.admissionId || null,
      admissionNo: data.admissionNo || null,
      patientName: data.patientName || "",
      bed: data.bed || "",
      ward: data.ward || "",
      uhid: data.uhid || "",
      gender: data.gender || "",
      age: data.age || "",
      consultant: data.consultant || "",
      diagnosis: data.diagnosis || "",
      admissionDate: data.admissionDate || null,
    }),

  clearPatient: () =>
    set({
      patientId: null,
      admissionId: null,
      admissionNo: null,
      patientName: "",
      bed: "",
      ward: "",
      uhid: "",
      gender: "",
      age: "",
      consultant: "",
      diagnosis: "",
      admissionDate: null,
      activeFormId: null,
      copyTrigger: 0,
    }),
}));

export default usePatientContext;
