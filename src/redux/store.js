import { configureStore, createListenerMiddleware } from "@reduxjs/toolkit";
import { persistStore, persistReducer } from "redux-persist";
import { combineReducers } from "redux";
import storage from "redux-persist/lib/storage";

import chatReducer from "./chatSlice";
import appointmentsSlice from "./appointmentsSlice";
import doctorsSlice from "./doctorsSlice";
import symptomsSlice from "./symptomsSlice";
import examinationSlice from "./examinationSlice";
import diagnosisSlice from "./diagnosisSlice";
import adviceSlice from "./adviceSlice";
import investigationSlice from "./investigationSlice";
import medicationSlice from "./medicationSlice";
import vitalsSlice from "./vitalsSlice";
import medicalhistorySlice from "./medicalhistorySlice";
import caseManagerSlice from "./caseManagerSlice";
import followUpSlice from "./followUpSlice";
import vaccineSlice from "./vaccineSlice";
import growthChartSlice from "./growthChartSlice";
import doctorWebsiteSlice from "./doctorWebsiteSlice";
import obstetricSlice from "./obstetricSlice";
import uploadDocSlice from "./uploadDocSlice";
import ddxSlice from "./ddxSlice";
import subscriptionReducer from "./subscriptionSlice";
import doctorModalReducer from "./doctorModalSlice";
import surgicalSlice from "./surgicalSlice";
import bulkMessagesSlice from "./bulkMessagesSlice";
import customModuleReducer from "./customModuleSlice";
import snapRxDigitizationSlice from "./snapRxDigitizationSlice";
import ipdSnapRxDigitizationSlice from "./ipd/ipdSnapRxDigitizationSlice";
import billingSlice from "./billingSlice";
import shortLinkSlice from "./shortLinkSlice";
import monetizationSlice from "./monetizationSlice";
import prescriptionSlice from "./prescriptionSlice";
import ipdSlice from "./ipd/ipdSlice";
import assessmentSlice from "./ipd/assessmentsFormSlice";
import otNotesSlice from "./ipd/otNotesSlice";
import crossReferralSlice from "./ipd/crossReferralSlice";
import inPatientsSlice from "./ipd/inPatientsSlice";
import consultantNotesSlice from "./ipd/consultantNotesSlice";
import progressNotesSlice from "./ipd/progressNotesSlice";
import medicalRecordsSlice from "./ipd/medicalRecordsSlice";
import labResultsSlice from "./ipd/labResultsSlice";
import printSettingsSlice from "./ipd/printSettingsSlice";
import dischargeSummarySlice from "./ipd/dischargeSummarySlice";
import ipdCustomModulesSlice from "./ipd/customModuleSlice";
import ipdTemplatesSlice from "./ipd/tempaltesSlice";
import wardAndBedManagementSlice from "./ipd/wardAndBedManagementSlice";
import billingPackageSlice from "./billingPackageSlice";
import permissionsSlice from "./permissions/permissionsSlice";
import researchDashboardSlice from "./ipd/researchDashboardSlice";
import cashlessCaseReducer, { cashlessCasePersistence, startCrossTabSync } from "../pages/ipd/nhcx/case/cashlessCaseSlice";

const persistConfig = {
  key: "root",
  storage,
  whitelist: ["doctors"],
};

const rootReducer = combineReducers({
  records: appointmentsSlice,
  chat: chatReducer,
  doctors: doctorsSlice,
  symptoms: symptomsSlice,
  examination: examinationSlice,
  assessment: assessmentSlice,
  otNotes: otNotesSlice,
  ipd: ipdSlice,
  surgical: surgicalSlice,
  diagnosis: diagnosisSlice,
  advice: adviceSlice,
  investigation: investigationSlice,
  medication: medicationSlice,
  vitals: vitalsSlice,
  medicalhistory: medicalhistorySlice,
  caseManager: caseManagerSlice,
  followUp: followUpSlice,
  vaccines: vaccineSlice,
  growthChart: growthChartSlice,
  doctorWebsite: doctorWebsiteSlice,
  obstetric: obstetricSlice,
  uploadDoc: uploadDocSlice,
  ddx: ddxSlice,
  subscription: subscriptionReducer,
  doctorModal: doctorModalReducer,
  bulkMessages: bulkMessagesSlice,
  customModules: customModuleReducer,
  billing: billingSlice,
  snapRx: snapRxDigitizationSlice,
  ipdSnapRx: ipdSnapRxDigitizationSlice,
  shortLink: shortLinkSlice,
  monetization: monetizationSlice,
  prescription: prescriptionSlice,
  inPatients: inPatientsSlice,
  consultantNotes: consultantNotesSlice,
  progressNotes: progressNotesSlice,
  medicalRecords: medicalRecordsSlice,
  labResults: labResultsSlice,
  crossReferral: crossReferralSlice,
  dischargeSummary: dischargeSummarySlice,
  printSettings: printSettingsSlice,
  ipdCustomModules: ipdCustomModulesSlice,
  ipdTemplates: ipdTemplatesSlice,
  wardAndBedManagement: wardAndBedManagementSlice,
  billingPackage: billingPackageSlice,
  permissions: permissionsSlice,
  researchDashboard: researchDashboardSlice,
  cashlessCase: cashlessCaseReducer,
});

const persistedReducer = persistReducer(persistConfig, rootReducer);

// Create listener middleware
const listenerMiddleware = createListenerMiddleware();

const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      immutableCheck: false,
      serializableCheck: false,
    }).prepend(listenerMiddleware.middleware)
      .concat(cashlessCasePersistence),
});

startCrossTabSync(store);

const persistor = persistStore(store);

export { store, persistor };
