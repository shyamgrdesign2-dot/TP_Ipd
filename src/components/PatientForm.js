import React, {
    useState,
    useEffect,
    useCallback,
    useMemo,
    useContext,
} from "react";
import { isMobile } from "react-device-detect";
import { Col, Row } from "react-bootstrap";
import { Form, Tabs, Button, message } from "antd";
import { useNavigate, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useFeatureIsOn } from "@growthbook/growthbook-react";

import { ADD, EDIT, GB_ISCRIBE, GB_SNAP_RX } from "../utils/constants";
import { errorMessage, getClinicName, isParentLinkEnabled } from "../utils/utils";

import TabHeader from "../components/tab_design/TabHeader";
import PersonalDetails from "../components/PersonalDetails";
import SecondaryDetails from "../components/SecondaryDetails";
import AddressDetails from "../components/AddressDetails";
import UploadProfile from "../components/UploadProfile";
import { viewPatient, addPatient, editPatient } from "../redux/appointmentsSlice";
import CommonModal from "../common/CommonModal";
import saveIcon from '../assets/images/save.svg';
import smartPad from '../assets/images/smartPad.svg';
import startConsultIcon from '../assets/images/startConsult.svg';
import { updateDob } from "../pages/vaccination/service";
import { getDecodedToken } from "../utils/localStorage";
import ParentLinkSection, { EMPTY_PARENT_LINK } from "./patientForm/ParentLinkSection";
import ApiPatientRelation from "../api/services/ApiPatientRelation";

/** Resolve child id from add/edit patient API payload (shapes vary by env). */
const readChildPatientId = (payload) => {
    if (payload == null || typeof payload !== "object") return null;
    const raw = payload.patient_unique_id
        ?? payload.patientUniqueId
        ?? payload.pm_patient_unique_id
        ?? payload.data?.patient_unique_id
        ?? payload.patient?.patient_unique_id;
    const id = raw == null ? "" : String(raw).trim();
    return id && id !== "undefined" && id !== "null" ? id : null;
};

// Body for Pm-Abha /patient-relation/link — always send relation_type.
const buildLinkPayload = (childId, parentLink) => ({
    child_patient_unique_id: String(childId),
    is_newborn: parentLink.isNewborn ? 1 : 0,
    ...(parentLink.birthOrder ? { birth_order: Number(parentLink.birthOrder) } : {}),
    parents: parentLink.parents.map((p) => ({
        parent_patient_unique_id: String(p.patient_unique_id),
        relation_type: p.relation,
    })),
});

const { TabPane } = Tabs;

function PatientForm({ mode = ADD, patient_data }) {
    const navigate = useNavigate();
    const location = useLocation();
    const dispatch = useDispatch();
    const { loading } = useSelector(
        (state) => state.records
    );
    const { profile } = useSelector((state) => state.doctors);

    const [form] = Form.useForm();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [patientData, setPatientData] = useState(null);
    const isSmartSyncAccessableFromGB = useFeatureIsOn(
        GB_ISCRIBE
    );
    const isSnapRxAccessable = useFeatureIsOn(GB_SNAP_RX);

    // Parent link on Add + Edit (retry / link later) for allowlisted hospitals.
    const showParentLink = useMemo(() => isParentLinkEnabled(), []);
    const [parentLink, setParentLink] = useState(EMPTY_PARENT_LINK);

    // Check if user came from all patients page
    const isFromAllPatients = location.state?.from === "/all_patients";
    const isFromAddAppointment = location.state?.from === "/add-appointment";
    const isFromCreateAdmission = location.state?.from === "/ipd/create-admission";
    const returnPath = location.state?.returnPath;

    useEffect(() => {
        const getEditData = async () => {
            var sendData = {
                patient_unique_id: patient_data.patient_unique_id
            };
            await dispatch(viewPatient(sendData));
        }
        mode === EDIT && getEditData()
    }, []);

    // Prefill from the mother (or the first parent): a newborn has no own
    // number. Only empty fields are filled; the user can still edit them.
    useEffect(() => {
        if (!showParentLink || !parentLink.enabled) return;
        const source = parentLink.parents.find((p) => p.relation === "mother") || parentLink.parents.find((p) => p.relation);
        if (!source) return;
        const current = form.getFieldsValue(["pm_contact_no", "pm_fullname"]);
        const patch = {};
        if (!current.pm_contact_no && source.phone) patch.pm_contact_no = source.phone;
        if (!current.pm_fullname && source.relation === "mother" && source.name) patch.pm_fullname = `Baby of ${source.name}`;
        if (Object.keys(patch).length) form.setFieldsValue(patch);
    }, [showParentLink, parentLink.enabled, parentLink.parents, form]);

    const showHideModal = useCallback(() => {
        setIsModalOpen(!isModalOpen);
    }, [isModalOpen]);

    const handleConsult = () => {
        navigate("/prescription", { state: { patient_data: patientData } });
    }
    const handleSmartRx = () => {
        navigate("/smart-prescription", { state: { patient_data: patientData } })
    }
    const handleSnapRx = () => {
        navigate("/snap-rx", { state: { patient_data: patientData } })
    }

    const onFinish = () => {
        const decodedToken = getDecodedToken();
        const hospital_bid = decodedToken?.result?.hospital_business_id;
        form.validateFields().then(async (values) => {
            const shouldLink = showParentLink && parentLink.enabled && parentLink.parents.length > 0;
            if (showParentLink && parentLink.enabled) {
                if (!parentLink.parents.length) {
                    message.error("Select at least one parent, or turn off Parent Link");
                    return;
                }
                const pending = parentLink.parents.find((p) => !p.relation);
                if (pending) {
                    message.error(`Choose the relation for "${pending.name}" first`);
                    return;
                }
                if (parentLink.isNewborn && !values.pm_dob) {
                    message.error("Date of birth is required for a newborn");
                    return;
                }
            }
            const finalValues = {
                ...values,
                pm_reference_id: values.pm_reference_id ? values.pm_reference_id : '',
                pm_salutation: values.pm_salutation !== undefined ? values.pm_salutation : '',
                pm_pincode: values.pm_pincode !== undefined ? values.pm_pincode : '',
                pm_dob: values['pm_dob'] ? values['pm_dob'].format('YYYY-MM-DD') : values['dob'],
                pm_city: values.pm_city !== undefined ? values.pm_city : '',
                pm_state: values.pm_state !== undefined ? values.pm_state : '',
                pm_address: values.pm_address !== undefined ? values.pm_address : '',
                pm_blood_group: values.pm_blood_group !== undefined && values.pm_blood_group !== null ? values.pm_blood_group : '',
                pm_married_status: values.pm_married_status !== undefined && values.pm_married_status !== null ? values.pm_married_status : '',
                pm_occupation: values.pm_occupation !== undefined && values.pm_occupation !== null ? values.pm_occupation : '',
                pm_email: values.pm_email !== undefined && values.pm_email !== null ? values.pm_email : '',
                pm_aadhar_card_number: values.pm_aadhar_card_number !== undefined && values.pm_aadhar_card_number !== null ? values.pm_aadhar_card_number : '',
            };
            
            // Remove null values to avoid sending them to backend
            Object.keys(finalValues).forEach(key => {
                if (finalValues[key] === null) {
                    delete finalValues[key];
                }
            });
            
            delete finalValues['pm_dob_show'];

            if (mode === EDIT) {
                finalValues['patient_unique_id'] = patient_data.patient_unique_id
            }

            const action = mode === EDIT ? await dispatch(editPatient(finalValues)) : await dispatch(addPatient(finalValues));
            if (action.meta.requestStatus === "fulfilled") {
                // Patient exists now; a failed link must not block navigation.
                if (shouldLink) {
                    const childId = mode === EDIT
                        ? (readChildPatientId(patient_data) || readChildPatientId(action.payload))
                        : readChildPatientId(action.payload);
                    if (!childId) {
                        message.error(
                            mode === ADD
                                ? "Patient added, but parent link was skipped (missing patient id). Open Edit Patient to link parents."
                                : "Patient saved, but parent link was skipped (missing patient id).",
                        );
                    } else {
                        try {
                            await ApiPatientRelation.link(buildLinkPayload(childId, parentLink));
                            message.success(mode === ADD ? "Patient added and parent linked" : "Parent linked");
                        } catch (e) {
                            message.error(
                                `${mode === ADD ? "Patient added" : "Patient saved"}, but parent link failed: ${e?.message || "Request failed"}. Open Edit Patient to try linking again.`,
                            );
                        }
                    }
                }
                const clinic_name = getClinicName(profile?.hospital_data);
                window.Moengage.track_event("TP_Patient_added", {
                    clinic_name,
                    "patient_number": patient_data?.pm_contact_no,
                    "patient_id": patient_data?.patient_unique_id
                });
                if (
                    mode === EDIT &&
                    patient_data.pm_dob !== finalValues.pm_dob
                ) {
                    const payload = {
                        patient_uid: patient_data?.patient_unique_id,
                        patient_pid: patient_data?.pm_pid,
                        hospital_bid:
                            patient_data?.hm_business_id ||
                            patient_data?.hospital_business_id || hospital_bid,
                        hospital_id:
                            patient_data?.hm_id || profile?.hospital_data?.[0]?.hm_id,
                        updated_dob: finalValues.pm_dob,
                    };
                    await updateDob(payload);
                }

                // Handle navigation based on source page
                if (isFromAllPatients) {
                    navigate("/all_patients", {
                        replace: true,
                        state: {
                            showMessage: true,
                            messageType: mode === EDIT ? 'updated' : 'added'
                        }
                    });
                } else if (isFromAddAppointment) {
                    navigate("/add-appointment", {
                        replace: true,
                        state: {
                            ...location.state,
                            patient_data: { ...action.payload },
                        }
                    });
                } else if (isFromCreateAdmission && returnPath) {
                    // Return to create admission page with new patient data
                    navigate(returnPath, {
                        replace: true,
                        state: {
                            patient_data: { ...action.payload },
                        }
                    });
                } else {
                    if (isMobile || (!isSmartSyncAccessableFromGB && !isSnapRxAccessable )) {
                        mode === EDIT ?
                            navigate("/patient_details", {
                                replace: true,
                                state: {
                                    patient_data: { ...patient_data, ...action.payload }
                                }
                            }) :
                            navigate("/prescription", {
                                replace: true,
                                state: { patient_data: action.payload }
                            });
                    } else {
                        if (mode !== EDIT) {
                            setIsModalOpen(true);
                            setPatientData(action.payload);
                        }
                        if (mode === EDIT) {
                            navigate("/patient_details", {
                                replace: true,
                                state: {
                                    patient_data: { ...patient_data, ...action.payload }
                                }
                            });
                        }
                    }
                }
            } else {
                errorMessage(action.error);
            }
        }).catch(info => {
            console.log('info', info)
        });
    };

    return (
        <>
            {isMobile && (
                <TabHeader
                    flag={2}
                    mode={mode}
                    title={mode === EDIT ? "Edit Patient Details" : "Add New Patient"}
                    loading={loading}
                    onClick={onFinish} />
            )}
            <Form
                form={form}
                layout="vertical"
                className="form_addnewpatient patient-form">
                <div className={isMobile ? "" : "border rounded-4 appointment-wrap"}>
                    <div className={isMobile ? "p-30 pt-0" : "p-30 overflow-y-auto"} style={{ height: 'calc(100vh - 242px)' }}>
                        <Row className="justify-content-between">
                            <Col sm={8}>
                                {isMobile ? (
                                    <div className="tabs-patient">
                                        <Tabs defaultActiveKey="1">
                                            <TabPane tab="Personal Details" key="1">
                                                <PersonalDetails form={form} mode={mode} patient_data={patient_data} />
                                            </TabPane>
                                            <TabPane tab="Secondary Details" key="2">
                                                <SecondaryDetails form={form} mode={mode} patient_data={patient_data} />
                                            </TabPane>
                                            <TabPane tab="Address Details" key="3">
                                                <AddressDetails form={form} />
                                            </TabPane>
                                            {showParentLink && (
                                                <TabPane tab="Parent Link" key="4">
                                                    <ParentLinkSection value={parentLink} onChange={setParentLink} />
                                                </TabPane>
                                            )}
                                        </Tabs>
                                    </div>
                                ) : (
                                    <>
                                        <PersonalDetails form={form} mode={mode} patient_data={patient_data} />
                                        <hr className="mb-3 mt-3" />
                                        {showParentLink && (
                                            <>
                                                <ParentLinkSection value={parentLink} onChange={setParentLink} />
                                                <hr className="mb-3 mt-3" />
                                            </>
                                        )}
                                        <SecondaryDetails form={form} mode={mode} patient_data={patient_data} />
                                        <hr className="mb-3 mt-3" />
                                        <AddressDetails form={form} />
                                    </>
                                )}
                            </Col>
                            <Col sm={3} className="mt-5">
                                <UploadProfile form={form} mode={mode} />
                            </Col>
                        </Row>
                    </div>
                    {!isMobile && (
                        <>
                            <hr className="my-0" />
                            <div className="text-end p-20">
                                <button type="button" className="btn btn-text text-decoration-underline me-3" onClick={() => mode === EDIT ? navigate(-1) : isFromAddAppointment ? navigate("/add-appointment", {
                                    replace: true,
                                    state: {
                                        ...location.state
                                    }
                                }) : navigate(-2)}>
                                    Cancel
                                </button>
                                <Button
                                    className='btn btn-primary3 me-30 btn-41 px-4'
                                    onClick={onFinish}
                                    loading={loading}>
                                    {mode === EDIT
                                        ? 'Save'
                                        : (isFromAllPatients || isFromAddAppointment || isFromCreateAdmission )
                                            ? 'Add Patient'
                                            : 'Add Patient to Consult'
                                    }
                                </Button>
                            </div>
                            <CommonModal
                                isModalOpen={isModalOpen}
                                onCancel={showHideModal}
                                modalWidth={!(isSmartSyncAccessableFromGB && isSnapRxAccessable ) ? 500 : 400}
                                title={"Patient Added"}
                                modalBody={
                                    <>
                                        <div className="rounded-10px p-2 patient-details" style={{ borderRadius: "10px", background: "rgba(25, 187, 122, 0.10)" }}>
                                            <div className="d-flex align-items-center">
                                                <img className='me-3' src={saveIcon} alt="Warning" />
                                                <span>
                                                    Patient has been successfully added.
                                                </span>
                                            </div>
                                        </div>
                                        <div className="mt-4">
                                            <div className="me-4 mb-2 text-decoration-underline btn p-0 text-main">
                                                Choose Action
                                            </div>

                                            { !(isSmartSyncAccessableFromGB && isSnapRxAccessable ) ?
                                                ( 
                                                    <div>
                                                        { isSmartSyncAccessableFromGB && !isMobile ? (
                                                                <div className="d-flex align-items-center mt-2" style={{ gap: "3.4rem" }}>
                                                                    <Button onClick={handleSmartRx} className="lh-lg btn btn-secondary3 btn-41 px-4 me-4">
                                                                        <img className='me-3' src={smartPad} alt="SmartRx" />
                                                                        <span>Start Smart Rx</span>
                                                                    </Button>
                                                                    <Button onClick={handleConsult} className="lh-lg btn btn-secondary2 btn-41 px-4 me-4">
                                                                        <img className='me-3' src={startConsultIcon} alt="Consult" />
                                                                        <span>Start Consult</span>
                                                                    </Button>
                                                                </div>
                                                            ) : isSnapRxAccessable &&  !isMobile ? (
                                                                <div className="d-flex align-items-center mt-2" style={{ gap: "3.4rem" }}>
                                                                    <Button onClick={handleSnapRx} className="lh-lg btn btn-secondary3 btn-41 px-4 me-4">
                                                                        <img className='me-3' src={smartPad} alt="SmartRx" />
                                                                        <span>Start Snap Rx</span>
                                                                    </Button>
                                                                    <Button onClick={handleConsult} className="lh-lg btn btn-secondary2 btn-41 px-4 me-4">
                                                                        <img className='me-3' src={startConsultIcon} alt="Consult" />
                                                                        <span>Start Consult</span>
                                                                    </Button>
                                                                </div>
                                                            ) : (
                                                                <Button onClick={handleConsult} className="lh-lg btn btn-secondary2 btn-41 px-4 me-4">
                                                                    <img className='me-3' src={startConsultIcon} alt="Consult" />
                                                                    <span>Start Consult</span>
                                                                </Button>
                                                            ) 
                                                        }
                                                    </div>
                                                ) : (
                                                    <div className="d-flex flex-column align-items-center justify-content-center g-4">
                                                        {isSmartSyncAccessableFromGB || isSnapRxAccessable && !isMobile ? (
                                                            <SmartDropdownButtons
                                                                // profile={profile}
                                                                patient_data={patientData}
                                                                navigate={navigate}
                                                            />
                                                        ) : (
                                                            <Button
                                                                className="btn btn-primary3 btn-text-white px-5 m-2 btn-41"
                                                                onClick={() => {
                                                                    window.Moengage.track_event("start_new_visit_click", {
                                                                    doctor_id: profile?.doctor_unique_id,
                                                                    patient_id:
                                                                        patient_data !== undefined
                                                                        ? patient_data.patient_unique_id
                                                                        : 0,
                                                                    });
                                                                    navigate("/prescription", {
                                                                    state: {
                                                                        patient_data: patient_data,
                                                                        send_path: "patient_details",
                                                                    },
                                                                    });
                                                                }}
                                                            >
                                                                {"Start New Consult"}
                                                            </Button>
                                                        )}
                                                    </div> 
                                                )
                                            }
                                        </div>
                                    </>
                                }
                            />
                        </>
                    )}
                </div>
            </Form>
        </>
    );
}

function SmartDropdownButtons({ patient_data, navigate }) {
  
    const isSmartSyncAccessableFromGB = useFeatureIsOn(GB_ISCRIBE);
    const isSnapRxAccessableFromGB = useFeatureIsOn(GB_SNAP_RX);
    
    const [open, setOpen] = React.useState(false);
    const arrowRef = React.useRef(null);
    const containerRef = React.useRef(null);

    const handleConsult = () => {
        navigate("/prescription", { state: { patient_data: patient_data } });
    }
    const handleSmartRx = () => {
        navigate("/smart-prescription", { state: { patient_data: patient_data } })
    }
    const handleSnapRx = () => {
        navigate("/snap-rx", { state: { patient_data: patient_data } })
    }
  
    React.useEffect(() => {
      function handleClickOutside(event) {
        if (
          containerRef.current &&
          !containerRef.current.contains(event.target)
        ) {
          setOpen(false);
        }
      }
      if (open) {
        document.addEventListener("mousedown", handleClickOutside);
      } else {
        document.removeEventListener("mousedown", handleClickOutside);
      }
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }, [open]);
  
    return (
      <div
        ref={containerRef}
        style={{ display: "flex", flexDirection: "column", width : "100%" }}
      >
        <div>
            <Button
                className="btn btn-primary3 btn-text-white mb-2 btn-41 d-flex justify-content-between align-items-center"
                style={{width:"100%"}}
                onClick={() => {
                    handleSmartRx();
                }}
            >
                <div className="">
                    <img className ="me-2" src={smartPad} alt="SmartRx" />
                    <span>
                        Start Smart Rx
                    </span>
                </div>
                <div
                    ref={arrowRef}
                    style={{
                        position: "absolute",
                        right: 24,
                        top: "50%",
                        transform: "translateY(-50%)",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                    }}
                    onClick={(e) => {
                        e.stopPropagation();
                        setOpen((o) => !o);
                    }}
                >
                    <i
                        class="icon-right"
                        style={{
                        display: "block",
                        transform: open ? "rotate(270deg)" : "rotate(180deg)",
                        color: "white",
                        }}
                    ></i>
                </div>
            </Button>
        </div>
        {open && 
          <div className="smart-rx-buttons-grp">
            {isSnapRxAccessableFromGB &&
              <div>
                <button
                  className={`smart-rx-buttons bottom-border ${isSnapRxAccessableFromGB && isSmartSyncAccessableFromGB ?  "bottom-br" : "border-radius-all"}`}
                  onClick={() => {
                    setOpen(false);
                    handleSnapRx();
                  }}
                >
                  <span style={{ padding: "0 3.4rem" }}>Start New SnapRx</span>
                </button>
              </div>
            }
            <div>
                <button
                  className={`smart-rx-buttons ${isSnapRxAccessableFromGB && isSmartSyncAccessableFromGB ?  "bottom-br" : "border-radius-all"}`}
                  onClick={() => {
                    setOpen(false);
                    handleConsult();
                  }}
                >
                  <span style={{ padding: "0 3.4rem" }}>Start New Consult</span>
                </button>
            </div>

          </div>
        }
      </div>
    );
}
  
  export default React.memo(PatientForm);
