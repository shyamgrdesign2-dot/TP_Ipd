import { create } from "zustand";
import { WORKSPACE } from "../constants";

const useWorkspaceStore = create((set) => ({
  mode: WORKSPACE.WARD,
  setMode: (mode) => set({ mode }),
  isWard: () => false,
  isPatient: () => false,
}));

useWorkspaceStore.subscribe((state) => {
  state.isWard = () => state.mode === WORKSPACE.WARD;
  state.isPatient = () => state.mode === WORKSPACE.PATIENT;
});

export default useWorkspaceStore;
