import React, { useState, useEffect, useCallback, useContext, useMemo } from "react";
import { Input, Button, Drawer, Tabs, Select, Card, Spin, Segmented, Tooltip, Checkbox, AutoComplete, message } from 'antd';

import { LoadingOutlined } from "@ant-design/icons";
import { useSelector, useDispatch } from "react-redux";
import { v4 as uuidv4 } from 'uuid';

import CommonModal from '../../common/CommonModal';
import alertIcon from '../../assets/images/alertIcon.svg';
import CashManagerContext from '../../context/CashManagerContext';
import { errorMessage, onlyNumberFormat, removeBeforeWhiteSpace } from "../../utils/utils";
import Investigationicon from "../../assets/images/Lab.svg";
import {
    addTemplate,
    updateTemplate,
    deleteTemplate,
    getInvestigationTemplates,
    getFrequentlySearchedInvestigation,
    fetchGenxInvestigationAccessToken,
    clearInvestigationOptions,
    getDurationUomLookup,
} from "../../redux/investigationSlice";

import TabInvestigationSearch from "../../components/tab_design/TabInvestigationSearch";

import { SortableContainer, SortableElement } from 'react-sortable-hoc';
import DifferentialDiagnosis from "../DifferentialDiagnosis";
import { setIsLabTestBox } from "../../redux/ddxSlice";

const RECURRING_DURATION_OPTIONS = [
    { value: "Day(s)", label: "Days" },
    { value: "Week(s)", label: "Weeks" },
    { value: "Month(s)", label: "Months" },
    { value: "Year(s)", label: "Years" },
];

function TabInvestigationBox({handleDDxDrawer, generatedDDx, investigationData: propInvestigationData, setInvestigationData: propSetInvestigationData, diagnosisData: propDiagnosisData, isIpd = false}) {

    const {
        selectedInvestigationList,
        parentOptionsList,
        durationUomLookup,
        templates,
        loading,
    } = useSelector((state) => state.investigation);
    const dispatch = useDispatch();

    const { isLabTestBox } = useSelector((state) => state.ddx);
    // Use context if available, otherwise use props
  const contextData = useContext(CashManagerContext);

  // Fallback to context if props are not provided
  const investigationData = propInvestigationData ?? contextData?.investigationData ?? [];
  const setInvestigationData = propSetInvestigationData ?? contextData?.setInvestigationData ?? (() => {});
  const diagnosisData = propDiagnosisData ?? contextData?.diagnosisData ?? [];

    const [ddxInvestigationOptionsList, setDdxInvestigationOptionsList] =
    useState([]);

    const filteredDdxInvestigationOptionsList = ddxInvestigationOptionsList?.filter(
            (e) =>
            ![...investigationData.map((e1) => e1.investigation_name)].includes(
                e.investigation_name
            )
        );

    useEffect(() => {
      if (diagnosisData?.length > 0 && generatedDDx?.length > 0) {
        let associatedLabTestsData = [];
        if (isLabTestBox) {
            associatedLabTestsData = generatedDDx?.find(
              (item) => item._id === isLabTestBox
            )?.labTests;
        } else {
            associatedLabTestsData = diagnosisData?.map((diagnosis) => {
              if (diagnosis?.isDDx) {
                return generatedDDx?.find(
                  (item) => item?._id === diagnosis?.unique_id
                )?.labTests;
              }
            })?.filter((item) => item);
        }
        
        const uniqueLabTests = [...new Set(associatedLabTestsData?.flat())];
        const ddxOptionsList = uniqueLabTests?.map((item) => {
          return {
            investigation_name: item,
            hm_type: 1,
            pms_default: 1,
            isDDx: true,
          };
        });
        setDdxInvestigationOptionsList(ddxOptionsList);
      } else if (diagnosisData?.length === 0) {
        setDdxInvestigationOptionsList([]);
      }
    }, [diagnosisData, isLabTestBox]);

    const [parentDrawer, setParentDrawer] = useState(false);
    const [childDrawer, setChildDrawer] = useState(false);
    const [childDrawerData, setChildDrawerData] = useState(null);

    const [templateDrawer, setTemplateDrawer] = useState(false);
    const [allTemplates, setAllTemplates] = useState([]);
    const [matchedTemplates, setMatchedTemplates] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isModalOpen1, setIsModalOpen1] = useState(false);
    const [removeTemplateId, setRemoveTemplateId] = useState(null);
    const [saveDrawer, setSaveDrawer] = useState(false);
    const [recurringDurationOptions, setRecurringDurationOptions] = useState([]);

    const [inputTemplateName, setInputTemplateName] = useState(null);
    const TAB_ADD_TEMPLATE = 1;
    const TAB_UPDATE_TEMPLATE = 2;
    const ADD_EDIT_TEMPLATE_TABS = [
        { key: TAB_ADD_TEMPLATE, label: "New Template" },
        { key: TAB_UPDATE_TEMPLATE, label: "Update Template" },
    ];
    const [tabChange, setTabChange] = useState(TAB_ADD_TEMPLATE);

    const [selectedIndex, setSelectedIndex] = useState(null);

    useEffect(() => {
        if (selectedInvestigationList.length > 0) {
            const updatedData = investigationData.map((e, i) => {
                return { ...e, ...selectedInvestigationList[i] };
            });
            setInvestigationData(updatedData);
        }
    }, [selectedInvestigationList]);

    useEffect(() => {
        dispatch(getInvestigationTemplates());
        if (isIpd) {
            dispatch(clearInvestigationOptions());
            dispatch(fetchGenxInvestigationAccessToken());
            dispatch(getDurationUomLookup());
        } else {
            dispatch(getFrequentlySearchedInvestigation());
        }
    }, []);

    const recurringFrequencyOptions = useMemo(() => {
        const lookupList = Array.isArray(durationUomLookup) ? durationUomLookup : [];

        return lookupList
            .map((item) => {
                const id =
                    item?.lookUpId ??
                    item?.lookupId ??
                    item?.lookup_id ??
                    item?.id ??
                    item?.value ??
                    item?.code ??
                    item?.lookupCode;
                const code =
                    item?.lookupCode ??
                    item?.lookup_code ??
                    item?.code ??
                    item?.durationUomCode ??
                    "";
                const label =
                    item?.lookupName ??
                    item?.lookup_name ??
                    item?.name ??
                    item?.label ??
                    item?.durationUomName ??
                    code ??
                    "";

                return {
                    value: JSON.stringify({ id, code, label }),
                    label,
                };
            })
            .filter((option) => option.label);
    }, [durationUomLookup]);

    const getRecurringDurationOptions = useCallback((query = "") => {
        const durationValue = onlyNumberFormat(query);

        if (!durationValue) return [];

        return RECURRING_DURATION_OPTIONS.map((option) => ({
            key: `${durationValue || "base"}-${option.value}`,
            value: durationValue ? `${durationValue} ${option.value}` : option.value,
            label: <>{`${durationValue} ${option.label}`}</>,
        }));
    }, []);

    const onRecurringIntegerKeyDown = useCallback((e) => {
        const allowedKeys = [
            "Backspace",
            "Delete",
            "ArrowLeft",
            "ArrowRight",
            "ArrowUp",
            "ArrowDown",
            "Tab",
            "Enter",
            "Home",
            "End",
        ];

        if (
            allowedKeys.includes(e.key) ||
            ((e.metaKey || e.ctrlKey) && ["a", "c", "v", "x"].includes(e.key.toLowerCase()))
        ) {
            return;
        }

        if (!/^\d$/.test(e.key)) {
            e.preventDefault();
        }
    }, []);

    useEffect(() => {
        setMatchedTemplates(templates);
        setAllTemplates(templates);
    }, [templates]);

    const onRemoveRow = (index) => {
        setInvestigationData(investigationData.filter((_, itemIndex) => itemIndex !== index));
        setSelectedIndex(null)
    };

    // Handle Parent Drawer
    const handleDrawerParent = useCallback(() => {
        if (isLabTestBox) {
          dispatch(setIsLabTestBox(null));
        } else {
          setParentDrawer(!parentDrawer);
        }
    }, [parentDrawer, isLabTestBox]);

    const onSelectParent = useCallback(
        (e) => {
            window.Moengage.track_event("investigation_select", {
                "value": e.investigation_name
            });
            const nextInvestigationData = [...investigationData, {
                ...e,
                note: "",
            }];
            setInvestigationData(nextInvestigationData);
            setSelectedIndex(nextInvestigationData.length - 1);
            handleDrawerParent()
        },
        [investigationData, setInvestigationData, handleDrawerParent]
    );

    // Handle Child Drawer
    const handleDrawerChild = useCallback((item) => {
        setChildDrawer(!childDrawer);
        setChildDrawerData(item)
    }, [childDrawer, childDrawerData]);

    // Handle Template Drawer
    const handleDrawerTemplate = useCallback(() => {
        setTemplateDrawer(!templateDrawer);
    }, [templateDrawer]);

    // Handle Save Drawer
    const handleDrawerSave = useCallback(() => {
        setInputTemplateName(null);
        setSaveDrawer(!saveDrawer);
    }, [saveDrawer]);

    const onTabChange = useCallback(
        (key) => {
            setInputTemplateName(null);
            setTabChange(key);
        },
        [tabChange]
    );

    const onSearch = (e) => {
        const searchQuery = e.target.value;
        if (searchQuery) {
            let filteredTemplates = templates.filter((template) => {
                return template.tit_template_name
                    .toLowerCase()
                    .includes(searchQuery.toLowerCase());
            });
            setMatchedTemplates(filteredTemplates);
        } else {
            setMatchedTemplates(templates);
        }
    };

    const onTemplateSelected = (template) => {
        window.Moengage.track_event("investigation_template_used", {
            "template_name": template.tit_template_name
        });
        const updatedData = template.investigation.map(e => {
            return { ...e, unique_id: uuidv4(), note: e.note ? e.note : "" }
        })
        setInvestigationData([...investigationData, ...updatedData]);
        handleDrawerTemplate();
    };

    const onDeleteTemplateClicked = async (tit_id) => {
        const action = await dispatch(deleteTemplate(tit_id));
        if (action.meta.requestStatus === "rejected") {
            errorMessage(action.error)
        }
    };

    const onChangeSaveTemplate = useCallback(
        (e) => {
            const updateQuery = removeBeforeWhiteSpace(e.target.value)
            setInputTemplateName(updateQuery);
        },
        [inputTemplateName]
    );

    const onAddTemplateClicked = async () => {
        if (investigationData.length === 0) {
            errorMessage('At least 1 investigation added')
        } else if (investigationData.filter(e => e.investigation_name == "").length > 0) {
            errorMessage('Please fillup investigation name')
        } else {
            var sendData = {
                tit_template_name: inputTemplateName,
                investigation: investigationData,
            };
            const action = await dispatch(addTemplate(sendData));
            if (action.meta.requestStatus === "fulfilled") {
                setInputTemplateName(null);
                handleDrawerSave();
            }
        }
    };

    const onSearchTemplate = useCallback(() => {
        setInputTemplateName(null);
    }, [inputTemplateName]);

    const onSelectTemplate = useCallback(
        (data, e) => {
            setInputTemplateName(e.key);
        },
        [inputTemplateName]
    );

    const onUpdateTemplateClicked = async () => {
        if (investigationData.length === 0) {
            errorMessage('At least 1 investigation added')
        } else if (investigationData.filter(e => e.investigation_name == "").length > 0) {
            errorMessage('Please fillup investigation name')
        } else {
            var data = JSON.parse(inputTemplateName);
            var sendData = {
                tit_id: data.tit_id,
                tit_template_name: data.tit_template_name,
                investigation: investigationData,
            };
            const action = await dispatch(updateTemplate(sendData));
            if (action.meta.requestStatus === "fulfilled") {
                setInputTemplateName(null);
                handleDrawerSave();
            }
        }
    };

    const showHideModal = useCallback((template_id) => {
        template_id !== undefined ? setRemoveTemplateId(template_id) : setRemoveTemplateId(null)
        setIsModalOpen(!isModalOpen);
    }, [isModalOpen]);

    //Template Remove
    const DELETE_MODAL = useMemo(() => {
        return (
            <CommonModal
                isModalOpen={isModalOpen}
                onCancel={showHideModal}
                modalWidth={500}
                title={"You may lose your data"}
                modalBody={
                    <>
                        <div className="alert-warning rounded-10px p-2 patient-details">
                            <div className="d-flex align-items-center">
                                <img className='me-3' src={alertIcon} alt="Warning" />
                                <span>
                                    Are you sure you want to delete this template?
                                </span>
                            </div>
                        </div>
                        <div className="mt-4">
                            <div className="d-flex align-items-center mt-2 justify-content-end">
                                <div onClick={() => {
                                    onDeleteTemplateClicked(removeTemplateId)
                                    showHideModal()
                                }}
                                    className="me-4 text-decoration-underline btn p-0 text-main">
                                    Yes Delete
                                </div>
                                <Button onClick={showHideModal} className="lh-lg btn btn-primary3 btn-41 px-4">
                                    <span>No</span>
                                </Button>
                            </div>
                        </div>
                    </>
                }
            />
        );
    }, [isModalOpen]);

    //Child Componet
    // const TABLE_INVESTIGATION = useMemo(() => {
    //     return (
    //         investigationData.length > 0 &&
    //         investigationData.map((item, index) => {
    //             return (
    //                 <div key={index} style={{ width: item.investigation_name.length > 12 && item.investigation_name.length < 24 ? `${item.investigation_name.length * 10.5}px` : item.investigation_name.length >= 24 ? '256px' : '150px' }} className="d-flex align-items-center justify-content-between text-truncate closable-chips closable-chips-active">
    //                     <div className="text-truncate p-2" onClick={() => handleDrawerChild({ ...item, index: index })}>
    //                         <div className="text-truncate">{item.investigation_name}
    //                             {item.note ? (
    //                                 <div className="text-truncate small">{item.note}</div>
    //                             ) : (
    //                                 <div className="text-truncate small">Add Details</div>
    //                             )}
    //                         </div>
    //                     </div>
    //                     <Button type="text" className="rounded-0 btn-close-chips" onClick={() => onRemoveRow(index)}>
    //                         <i className="icon-Cross"></i>
    //                     </Button>
    //                 </div>
    //             );
    //         })
    //     );
    // }, [investigationData]);

    const getChipDetails = (item = {}) => {
        const details = [];

        if (item.isRecurringService) {
            const frequency = [
                item.recurringIntervalValue,
                item.recurringIntervalUnitName,
            ].filter(Boolean).join(" ");
            const recurringParts = [
                frequency ? `Every ${frequency}` : "",
                item.recurringDuration ? `Till ${item.recurringDuration}` : "",
            ].filter(Boolean);

            details.push(`Recurring: ${recurringParts.join(" | ") || "true"}`);
        }

        if (item.note) {
            details.push(item.note);
        }

        if (!details.length) {
            details.push("Add Details");
        }

        return details.join(" • ");
    };

    const getChipWidth = (item = {}) => {
        const contentLength = `${item.investigation_name || ""} ${getChipDetails(item)}`.length;
        return `${Math.min(Math.max(contentLength * 8.5, 170), 440)}px`;
    };

    const SortableItem = SortableElement(({ item }) => (
        <div
            style={{
                width: getChipWidth(item),
                maxWidth: "100%",
            }}
            className={"d-flex align-items-center justify-content-between closable-chips closable-chips-active"}
        >
            <div className="p-2 flex-grow-1" style={{ minWidth: 0 }} onClick={() => handleDrawerChild(item)}>
                <div>
                    <div style={{ whiteSpace: "normal", lineHeight: "20px" }}>
                        {item.investigation_name}
                    </div>
                    <div className="small" style={{ whiteSpace: "normal", lineHeight: "18px" }}>
                        {getChipDetails(item)}
                    </div>
                </div>
            </div>
            <Button type="text" className="rounded-0 btn-close-chips" onClick={() => onRemoveRow(item.index)}>
                <i className="icon-Cross"></i>
            </Button>
        </div>
    ));

    const SortableList = SortableContainer(({ items }) => {
        return (
            <div className="d-flex flex-wrap">
                {items.map((item, index) => (
                    <SortableItem
                        key={`item-${index}`}
                        index={index}
                        item={{ ...item, index }}
                    />
                ))}
            </div>
        );
    });

    const TABLE_INVESTIGATION = useMemo(() => {
        return (
            investigationData.length > 0 && (
                <SortableList
                    items={investigationData}
                    onSortEnd={({ oldIndex, newIndex }) => {
                        const newInvestigationData = [...investigationData];
                        const [movedItem] = newInvestigationData.splice(oldIndex, 1);
                        newInvestigationData.splice(newIndex, 0, movedItem);
                        setInvestigationData(newInvestigationData);
                    }}
                    axis="xy"
                    pressDelay={100}
                />
            )
        );
    }, [investigationData, childDrawerData]);

    //Template Componet
    const TEMPLATE_CONTENT = useMemo(() => {
        return (
            <>
                <div>
                    <div className="medicine-templates">
                        <Input className="popinput" placeholder="Search Templates" onChange={onSearch} prefix={<i className='icon-search me-2'></i>} allowClear />
                    </div>
                    <div className="tab-template-height" >
                        {matchedTemplates.length > 0 &&
                            matchedTemplates.map((template, i) => {
                                return (
                                    <div className="align-items-center d-flex justify-content-between medicine-templates" key={i}>
                                        <div className="align-items-center d-flex text-truncate w-100" onClick={() => onTemplateSelected(template)}>
                                            <div className="round-box"><i className="icon-template"></i></div>
                                            <div className="text-truncate w-100">
                                                <div className="title text-main2">{template.tit_template_name}</div>
                                                <div className="text-truncate">
                                                    {template.investigation.map((item, ii) => {
                                                        return (
                                                            <span key={ii}>{`${item.investigation_name}${template.investigation.length - 1 != ii ? ", " : ""
                                                                }`}</span>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>
                                        <Button className="btn btn-delete-prescription p-0 ms-3" onClick={() => showHideModal(template.tit_id)}>
                                            {template.loading ? (
                                                <Spin
                                                    indicator={
                                                        <LoadingOutlined style={{ fontSize: 22 }} spin />
                                                    }
                                                />
                                            ) : (
                                                <i className="icon-delete"></i>
                                            )}
                                        </Button>
                                    </div>
                                )
                            })}
                    </div>
                </div>
            </>
        );
    }, [templateDrawer, matchedTemplates]);

    //Save Componet
    const SAVE_CONTENT = useMemo(() => {
        return (
            <>
                <div className="d-flex justify-content-between align-items-center border-bottom templatepopover">
                    <Tabs
                        defaultActiveKey={TAB_ADD_TEMPLATE}
                        items={ADD_EDIT_TEMPLATE_TABS}
                        onChange={onTabChange}
                        className="w-100" />
                </div>
                {tabChange === TAB_ADD_TEMPLATE ? (
                    <div className="medicine-templates d-flex">
                        <Input
                            allowClear
                            value={inputTemplateName && inputTemplateName}
                            className="popinput inputheight41"
                            placeholder="Template Name"
                            onChange={onChangeSaveTemplate}
                        />
                        <Button
                            className="btn btn-primary3 btn-41 ms-3"
                            loading={loading}
                            disabled={inputTemplateName ? false : true}
                            onClick={onAddTemplateClicked}
                        >
                            {" Save "}
                        </Button>
                    </div>
                ) : (
                    <div className="medicine-templates d-flex">
                        <Select
                            showSearch
                            value={inputTemplateName && JSON.parse(inputTemplateName).tit_template_name}
                            className="autocomplete-custom w-100 popinput inputheight41"
                            placeholder="Select Template"
                            onSearch={onSearchTemplate}
                            onSelect={onSelectTemplate}
                            optionLabelProp="label"
                            options={allTemplates.map((template) => {
                                return {
                                    key: JSON.stringify(template),
                                    value: template.tit_template_name,
                                    label: (
                                        <div key={template.tit_id}>
                                            {template.tit_template_name}
                                        </div>
                                    ),
                                };
                            })}
                            optionRender={(option) => (
                                <div className="align-items-center d-flex text-truncate w-100">
                                    <div className="round-box"><i className="icon-template"></i></div>
                                    <div className="text-truncate w-100">
                                        <div className="title text-main2">{option.data.value}</div>
                                        <div className="text-truncate">
                                            {JSON.parse(option.data.key).investigation.map((item, ii) => {
                                                return (
                                                    <span key={ii}>{`${item.investigation_name}${JSON.parse(option.data.key).investigation.length - 1 != ii ? ", " : ""
                                                        }`}</span>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            )}
                        />
                        <Button
                            className="btn btn-primary3 btn-41 ms-3"
                            loading={loading}
                            disabled={inputTemplateName ? false : true}
                            onClick={onUpdateTemplateClicked}
                        >
                            {" Update "}
                        </Button>
                    </div>
                )}
            </>
        );
    }, [tabChange, saveDrawer, inputTemplateName, loading, allTemplates]);

    const onChangeInputNoteChild = useCallback(
        (e) => {
            setChildDrawerData({ ...childDrawerData, note: e.target.value })
        },
        [childDrawerData]
    );

    const onChangeRecurringService = useCallback(
        (e) => {
            const checked = e.target.checked;
            setChildDrawerData({
                ...childDrawerData,
                isRecurringService: checked,
                recurringIntervalValue: checked ? childDrawerData?.recurringIntervalValue || "" : "",
                recurringIntervalUnit: checked ? childDrawerData?.recurringIntervalUnit || "" : "",
                recurringIntervalUnitName: checked ? childDrawerData?.recurringIntervalUnitName || "" : "",
                recurringDuration: checked ? childDrawerData?.recurringDuration || "" : "",
            });
        },
        [childDrawerData]
    );

    const onChangeRecurringIntervalValue = useCallback(
        (e) => {
            setChildDrawerData({
                ...childDrawerData,
                recurringIntervalValue: onlyNumberFormat(e.target.value),
            });
        },
        [childDrawerData]
    );

    const onChangeRecurringIntervalUnit = useCallback(
        (value) => {
            const unit = value ? JSON.parse(value) : {};
            setChildDrawerData({
                ...childDrawerData,
                recurringIntervalUnit: unit.id || "",
                recurringIntervalUnitName: unit.label || "",
            });
        },
        [childDrawerData]
    );

    const onSearchRecurringDuration = useCallback(
        (query) => {
            setRecurringDurationOptions(getRecurringDurationOptions(query));
            setChildDrawerData({
                ...childDrawerData,
                recurringDuration: onlyNumberFormat(query),
            });
        },
        [childDrawerData, getRecurringDurationOptions]
    );

    const onChangeRecurringDuration = useCallback(
        (value) => {
            setChildDrawerData({
                ...childDrawerData,
                recurringDuration: value || "",
            });
        },
        [childDrawerData]
    );

    const updateChild = (item) => {
        if (
            item?.isRecurringService &&
            (!String(item?.recurringIntervalValue || "").trim() ||
                !String(item?.recurringIntervalUnit || "").trim() ||
                !String(item?.recurringDuration || "").trim())
        ) {
            message.warning("Please fill recurring frequency and recurring till for recurring lab investigations.");
            return;
        }

        const { index, ...updatedReqData } = item;
        setInvestigationData(
            investigationData.map((investigation, investigationIndex) =>
                investigationIndex === index
                    ? { ...investigation, ...updatedReqData }
                    : investigation
            )
        );
        handleDrawerChild()
    }

    //Child Componet
    const CHILD_DRAWER_DATA = useMemo(() => {
        return (
            childDrawerData && (
                <>
                    <Card bordered={false} className="search-modalCard">
                        <div className='modalCard-header align-items-center justify-content-between d-flex'>
                            <div className='align-items-center d-flex'>
                                <Button type="text" className='btn btn-delete-prescription px-3 focus-none h-100' onClick={handleDrawerChild}>
                                    <i className='icon-Cross fs-3'></i>
                                </Button>
                                <div className="modal-title text-truncate-twolines">{childDrawerData.investigation_name}</div>
                            </div>
                            <Button className='btn btn-primary3 btn-41 px-4 me-20' onClick={() => updateChild(childDrawerData)}>
                                Done
                            </Button>
                        </div>
                    </Card>
                    <div className="p-4">
                        {isIpd && (
                            <div className="mb-3">
                                <Checkbox
                                    checked={Boolean(childDrawerData.isRecurringService)}
                                    onChange={onChangeRecurringService}
                                >
                                    Recurring Service
                                </Checkbox>
                                <div className="d-flex mt-3">
                                    <Input
                                        disabled={!childDrawerData.isRecurringService}
                                        value={childDrawerData.recurringIntervalValue}
                                        placeholder="Every"
                                        inputMode="numeric"
                                        className="me-2"
                                        style={{
                                            width: 96,
                                            height: 41,
                                            borderRadius: 6,
                                            textAlign: "center",
                                            background: childDrawerData.isRecurringService ? "#fff" : "#f5f5f5",
                                        }}
                                        onKeyDown={onRecurringIntegerKeyDown}
                                        onChange={onChangeRecurringIntervalValue}
                                    />
                                    <Select
                                        allowClear
                                        disabled={!childDrawerData.isRecurringService}
                                        value={childDrawerData.recurringIntervalUnitName || undefined}
                                        placeholder="Unit"
                                        options={recurringFrequencyOptions}
                                        className="autocomplete-custom w-100 inputheight41"
                                        onChange={onChangeRecurringIntervalUnit}
                                    />
                                </div>
                                <AutoComplete
                                    allowClear
                                    disabled={!childDrawerData.isRecurringService}
                                    value={childDrawerData.recurringDuration || ""}
                                    placeholder="Recurring Till"
                                    options={recurringDurationOptions}
                                    filterOption={false}
                                    defaultOpen={false}
                                    className="autocomplete-custom w-100 inputheight41 mt-3"
                                    onFocus={() => setRecurringDurationOptions([])}
                                    onKeyDown={onRecurringIntegerKeyDown}
                                    onSearch={onSearchRecurringDuration}
                                    onSelect={onChangeRecurringDuration}
                                    onClear={() => onChangeRecurringDuration("")}
                                />
                            </div>
                        )}
                        <Input.TextArea value={childDrawerData.note !== undefined && childDrawerData.note} placeholder="Enter any specific details here" className="textareaPlaceholder" rows={3} onChange={onChangeInputNoteChild} />
                    </div>
                </>
            )
        );
    }, [
        childDrawer,
        childDrawerData,
        getRecurringDurationOptions,
        isIpd,
        onChangeInputNoteChild,
        onChangeRecurringDuration,
        onChangeRecurringIntervalUnit,
        onChangeRecurringIntervalValue,
        onChangeRecurringService,
        onRecurringIntegerKeyDown,
        onSearchRecurringDuration,
        recurringDurationOptions,
        recurringFrequencyOptions,
    ]);

    const showHideClearData = useCallback(() => {
        setIsModalOpen1(!isModalOpen1);
    }, [isModalOpen1]);

    const onRemoveRows = () => {
        setInvestigationData([])
        showHideClearData()
    };

    //Remove All Rows
    const REMOVE_ALL_ROWS = useMemo(() => {
        return (
            <CommonModal
                isModalOpen={isModalOpen1}
                onCancel={showHideClearData}
                modalWidth={500}
                title={"You may lose your data"}
                modalBody={
                    <>
                        <div className="alert-warning rounded-10px p-2 patient-details">
                            <div className="d-flex align-items-center">
                                <img className='me-3' src={alertIcon} alt="Warning" />
                                <span>
                                    Are you sure you want to Clear Selected <b>Lab Investigation</b>?
                                </span>
                            </div>
                        </div>
                        <div className="mt-4">
                            <div className="d-flex align-items-center mt-2 justify-content-end">
                                <div onClick={onRemoveRows}
                                    className="me-4 text-decoration-underline btn p-0 text-main">
                                    <span>Yes, Clear</span>
                                </div>
                                <Button onClick={showHideClearData} className="lh-lg btn btn-primary3 btn-41 px-4">
                                    <span>No</span>
                                </Button>
                            </div>
                        </div>
                    </>
                }
            />
        );
    }, [isModalOpen1]);

    return (
        <>
            <div>
                <div className="d-flex align-items-center justify-content-between p-14-pb0">
                    <div className="d-flex align-items-center">
                        <img className='me-2' src={Investigationicon} alt="Investigation" />
                        <div className="title-common">Lab Investigation</div>
                    </div>

                    <div className="d-flex align-items-center">
                        <button className='btn d-flex align-items-center btn-text' onClick={handleDrawerTemplate}> <i className="icon-template me-2"></i> <span>Templates</span></button>
                        <Tooltip placement="bottom" title={(investigationData.length > 0) ? "" : "Please enter some Investigation to save a template"}>
                            <button className='btn d-flex align-items-center btn-text' onClick={() => (investigationData.length > 0) && handleDrawerSave()} > <i className="icon-save me-2"></i> <span>Save</span></button>
                        </Tooltip>
                        <button onClick={showHideClearData} className="btn btn-text clear-text d-flex align-items-center" disabled={investigationData.length > 0 ? false : true}>
                            <i className="icon-eraser1 me-2"></i> <span>Clear</span>
                        </button>
                    </div>
                    <Drawer title="Investigation Templates" placement="right" onClose={handleDrawerTemplate} open={templateDrawer} className="modalWidth-563" width="auto">
                        {TEMPLATE_CONTENT}
                    </Drawer>

                    <Drawer title="Save Template" placement="right" onClose={handleDrawerSave} open={saveDrawer} className="modalWidth-563" width="auto">
                        {SAVE_CONTENT}
                    </Drawer>
                </div>
                <div className="d-flex flex-wrap p-14-pb0">
                    {TABLE_INVESTIGATION}
                    <Drawer closeIcon={false} placement="right" onClose={handleDrawerChild} open={childDrawer} className="modalWidth-563" width="auto">
                        {CHILD_DRAWER_DATA}
                    </Drawer>
                </div>
                <div className="p-14 py-0">
                    <div className="inputheight38 border rounded-10px d-flex align-items-center" onClick={handleDrawerParent}>
                        <i className='icon-search mx-2'></i>
                        <span className="fontroboto backbar fw-normal">Search Lab Investigation</span>
                    </div>
                    { filteredDdxInvestigationOptionsList?.length > 0 && <DifferentialDiagnosis handleDDxDrawer={handleDDxDrawer} ddxOptionsList={filteredDdxInvestigationOptionsList} onSelectParent={onSelectParent} />}
                </div>
                <Drawer closeIcon={false} placement="right" onClose={handleDrawerParent} open={parentDrawer || isLabTestBox} width={'100%'} className="searchdrawer-content">
                    {(parentDrawer || isLabTestBox) && (<TabInvestigationSearch passIndex={isLabTestBox ? investigationData?.length - 1 : selectedIndex} onClose={handleDrawerParent} ddxOptionsList={filteredDdxInvestigationOptionsList} investigationData={investigationData} setInvestigationData={setInvestigationData} isIpd={isIpd} />)}
                </Drawer>
                <div className="d-flex flex-wrap p-14-pb0 overflow-hidden" style={{ maxHeight: '114px' }}>
                    {parentOptionsList.length > 0 &&
                        parentOptionsList.filter(e => ![...investigationData.map(e1 => e1.investigation_name)].includes(e.investigation_name)).map((item, i) => {
                            return (
                                <div className="position-relative">
                                    <Button key={i} type="text" style={{ width: item.investigation_name.length > 26 && '250px' }} className={`${item.investigation_name.length > 26 && 'chips-custom-break'} btn btn-primary2 chips-custom mb-14 me-14`} onClick={() => onSelectParent({ ...item, unique_id: uuidv4() })}>{`${item.investigation_name}`}</Button>
                                    {(item?.hm_type === 1 && item?.um_id === 0) && <span className="position-absolute align-items-center small fs-12-1 d-inline-flex justify-content-center rounded-circle text-white" style={{width: 18, height: 18, background: '#c44ea2', right: 6, top: -6}}>Z</span>}
                                </div>
                            )
                        })}
                </div>
                {DELETE_MODAL}
                {REMOVE_ALL_ROWS}
            </div>
        </>
    );
}


export default React.memo(TabInvestigationBox);
