import React, { useState, useEffect, useContext, useCallback, useMemo, useRef } from "react";
import { AutoComplete, Button, Card, Row, Col, Input, Select, Checkbox, Tour, message } from 'antd';

import { useSelector, useDispatch } from "react-redux";
import { v4 as uuidv4 } from 'uuid';
import { useFeatureIsOn } from "@growthbook/growthbook-react";

import CashManagerContext from '../../context/CashManagerContext';
import {
    getDurationUomLookup,
    searchInvestigation,
    searchGenxInvestigation
} from "../../redux/investigationSlice";
import { updateDragDrop } from "../../redux/doctorsSlice";

import TabSearchHeader from "./TabSearchHeader";
import dragChips from '../../../src/assets/images/drag-chips.gif'
import apexAI from "../../../src/assets/images/apexAI.svg";
import tagNew from '../../../src/assets/images/tag-new.svg'

import { SortableContainer, SortableElement } from 'react-sortable-hoc';
import { getClinicName, onlyNumberFormat } from "../../utils/utils";
import { useLocation } from "react-router-dom";
import { getDecodedToken } from "../../utils/localStorage";
import { GB_APOLLO_DISABLE_FEATURE, GB_ZYDUS_USER } from "../../utils/constants";
import { env } from "../../EnvironmentConfig";

const RECURRING_DURATION_OPTIONS = [
    { value: "Day(s)", label: "Days" },
    { value: "Week(s)", label: "Weeks" },
    { value: "Month(s)", label: "Months" },
    { value: "Year(s)", label: "Years" },
];

function TabInvestigationSearch({ passIndex, onClose, ddxOptionsList, investigationData: propInvestigationData, setInvestigationData: propSetInvestigationData, isIpd = false }) {

    const {
        parentOptionsList,
        childOptionsList,
        durationUomLookup,
    } = useSelector((state) => state.investigation);
    const { dragDrop } = useSelector((state) => state.doctors);
    const dispatch = useDispatch();

    const { profile } = useSelector((state) => state.doctors);

    const { state } = useLocation();
    const { patient_data } = state;
    const contextData = useContext(CashManagerContext);
    const investigationData = propInvestigationData ?? contextData?.investigationData ?? [];
    const setInvestigationData = propSetInvestigationData ?? contextData?.setInvestigationData ?? (() => {});

    const [searchChildQuery, setSearchChildQuery] = useState("");
    const [childSearchOptions, setChildSearchOptions] = useState([]);
    const [recurringDurationOptions, setRecurringDurationOptions] = useState([]);

    const [selectedIndex, setSelectedIndex] = useState(passIndex);

    const isZydusUserAccessableFromGB = useFeatureIsOn(GB_ZYDUS_USER);
    const decodedToken = getDecodedToken();
    const tokenData = decodedToken?.result;

    const isApolloHosBusinessIdAccessableFromGB = useFeatureIsOn(GB_APOLLO_DISABLE_FEATURE);

    useEffect(() => {
        if (isIpd) {
            dispatch(getDurationUomLookup());
        }
    }, [dispatch, isIpd]);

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
            key: `${durationValue}-${option.value}`,
            value: `${durationValue} ${option.value}`,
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

    const hasIncompleteRecurringInvestigation = useCallback(
        () =>
            investigationData.some(
                (item) =>
                    item?.isRecurringService &&
                    (!String(item?.recurringIntervalValue || "").trim() ||
                        !String(item?.recurringIntervalUnit || "").trim() ||
                        !String(item?.recurringDuration || "").trim())
            ),
        [investigationData]
    );

    const handleDone = useCallback(() => {
        if (hasIncompleteRecurringInvestigation()) {
            message.warning("Please fill recurring frequency and recurring till for recurring lab investigations.");
            return;
        }

        onClose();
    }, [hasIncompleteRecurringInvestigation, onClose]);

    //Parent AutoComplete
    useEffect(() => {
        if (searchChildQuery) {
            const timeOutId = setTimeout(() => {
                dispatch(
                    isIpd
                        ? searchGenxInvestigation({ searchQuery: searchChildQuery, type: "child" })
                        : searchInvestigation({ searchQuery: searchChildQuery, type: "child" })
                );
            }, 500);
            return () => {
                clearTimeout(timeOutId);
            };
        }
    }, [searchChildQuery, isIpd]);

    useEffect(() => {
        const data = [];
        childOptionsList.map((e) => {
            return data.push({
                key: JSON.stringify({ ...e, unique_id: uuidv4() }),
                value: e.investigation_name
            });
        });
        if (searchChildQuery.length > 0) {
            !isIpd && searchChildQuery && childOptionsList.findIndex(e => e.investigation_name?.toLowerCase()?.trim() == searchChildQuery?.toLowerCase()?.trim()) === -1 && (propInvestigationData ? true : tokenData?.hospital_business_id != env.zydus_business_id && !isZydusUserAccessableFromGB && !isApolloHosBusinessIdAccessableFromGB) &&
                data.push({
                    key: JSON.stringify({
                        unique_id: uuidv4(),
                        change: 1,
                        investigation_name: searchChildQuery
                    }),
                    value: searchChildQuery
                });
        }
        setChildSearchOptions(data);
    }, [childOptionsList, isIpd, searchChildQuery]);

    const onSearchParent = useCallback(
        (query) => {
            setSearchChildQuery(query);
        },
        [searchChildQuery]
    );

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
            setSearchChildQuery("")
        },
        [investigationData, setInvestigationData]
    );

    const onRemoveRow = (index) => {
        setInvestigationData(investigationData.filter((_, itemIndex) => itemIndex !== index));
        setSelectedIndex(null)
    };

    // Tour Drag & Drop
    const [tourOpen, setTourOpen] = useState(false);
    const tourRef = useRef(null);

    useEffect(() => {
        // dispatch(updateDragDrop(''));
        setTimeout(() => {
            if (investigationData?.length > 1 && !dragDrop?.lab_investigation) {
                setTourOpen(true)

            }
        }, 400);
    }, [investigationData]);

    const onTourHandle = () => {
        setTourOpen(!tourOpen)
        dispatch(updateDragDrop('lab_investigation'));
    }

    const steps = [
        {
            description:
                <>
                    <div className="fw-medium fs-18 pt-3">Reorder chips <img className="img-fluid ms-2" src={tagNew} /></div>
                    <div className="pt-1">Hold and drag the chips to reorder them.</div>
                    <img className="img-fluid my-2 rounded-2" style={{backgroundColor: '#E2E2EA80'}} width={329} height={107} src={dragChips} />
                </>
            ,
            target: () => tourRef.current,
            nextButtonProps: {
                children: 'Okay',
                onClick: onTourHandle
            }
        }
    ];

    //Child Componet
    // const TABLE_INVESTIGATION = useMemo(() => {
    //     return (
    //         investigationData.length > 0 &&
    //         investigationData.map((item, index) => {
    //             return (
    //                 <div key={index} style={{ width: item.investigation_name.length > 12 && item.investigation_name.length < 24 ? `${item.investigation_name.length * 10.5}px` : item.investigation_name.length >= 24 ? '256px' : '150px' }} className={`${selectedIndex == index && "closable-chips-active"} d-flex align-items-center justify-content-between text-truncate closable-chips`}>
    //                     <div className="text-truncate p-2" onClick={() => {
    //                         setSelectedIndex(index)
    //                     }}>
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
    // }, [investigationData, selectedIndex]);

    // Drag & Drop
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

        return details.length ? details.join(" • ") : "Add Details";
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
                zIndex: 9999,
            }}
            className={`${selectedIndex == item.index && "closable-chips-active"} d-flex align-items-center justify-content-between closable-chips`}
        >
            <div className="p-2 flex-grow-1" style={{ minWidth: 0 }} onClick={() => {
                setSelectedIndex(item.index)
            }}>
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
    }, [investigationData, selectedIndex]);

    const onChangeInputNoteChild = useCallback(
        (e) => {
            setInvestigationData(
                investigationData.map((item, index) =>
                    index === selectedIndex ? { ...item, note: e.target.value } : item
                )
            );
        },
        [selectedIndex, investigationData, setInvestigationData]
    );

    const updateSelectedInvestigation = useCallback(
        (updates) => {
            setInvestigationData(
                investigationData.map((item, index) =>
                    index === selectedIndex ? { ...item, ...updates } : item
                )
            );
        },
        [investigationData, selectedIndex, setInvestigationData]
    );

    const onChangeRecurringService = useCallback(
        (e) => {
            const checked = e.target.checked;
            const selectedItem = investigationData[selectedIndex] || {};
            updateSelectedInvestigation({
                isRecurringService: checked,
                recurringIntervalValue: checked ? selectedItem.recurringIntervalValue || "" : "",
                recurringIntervalUnit: checked ? selectedItem.recurringIntervalUnit || "" : "",
                recurringIntervalUnitName: checked ? selectedItem.recurringIntervalUnitName || "" : "",
                recurringDuration: checked ? selectedItem.recurringDuration || "" : "",
            });
        },
        [investigationData, selectedIndex, updateSelectedInvestigation]
    );

    const onChangeRecurringIntervalValue = useCallback(
        (e) => {
            updateSelectedInvestigation({
                recurringIntervalValue: onlyNumberFormat(e.target.value),
            });
        },
        [updateSelectedInvestigation]
    );

    const onChangeRecurringIntervalUnit = useCallback(
        (value) => {
            const unit = value ? JSON.parse(value) : {};
            updateSelectedInvestigation({
                recurringIntervalUnit: unit.id || "",
                recurringIntervalUnitName: unit.label || "",
            });
        },
        [updateSelectedInvestigation]
    );

    const onSearchRecurringDuration = useCallback(
        (query) => {
            setRecurringDurationOptions(getRecurringDurationOptions(query));
            updateSelectedInvestigation({
                recurringDuration: onlyNumberFormat(query),
            });
        },
        [getRecurringDurationOptions, updateSelectedInvestigation]
    );

    const onChangeRecurringDuration = useCallback(
        (value) => {
            updateSelectedInvestigation({
                recurringDuration: value || "",
            });
        },
        [updateSelectedInvestigation]
    );

    //Child Componet
    const CHILD_DRAWER_DATA = useMemo(() => {
        const selectedInvestigation = investigationData[selectedIndex] || {};

        return (
            selectedIndex != null && investigationData[selectedIndex] !== undefined && (
                <>
                    <div className="h-100">
                        <div className="selectedchip-header d-flex flex-column justify-content-center title px-20">
                            <span className="text-truncate-twolines">{selectedIndex != null && investigationData[selectedIndex].investigation_name}</span>
                        </div>
                        <div className="p-4">
                            {isIpd && (
                                <div className="mb-3">
                                    <Checkbox
                                        checked={Boolean(selectedInvestigation.isRecurringService)}
                                        onChange={onChangeRecurringService}
                                    >
                                        Recurring Service
                                    </Checkbox>
                                    <div className="d-flex align-items-center mt-3">
                                        <Input
                                            disabled={!selectedInvestigation.isRecurringService}
                                            value={selectedInvestigation.recurringIntervalValue}
                                            placeholder="Every"
                                            inputMode="numeric"
                                            className="me-2"
                                            style={{
                                                width: 96,
                                                height: 41,
                                                borderRadius: 6,
                                                textAlign: "center",
                                                background: selectedInvestigation.isRecurringService ? "#fff" : "#f5f5f5",
                                            }}
                                            onKeyDown={onRecurringIntegerKeyDown}
                                            onChange={onChangeRecurringIntervalValue}
                                        />
                                        <Select
                                            allowClear
                                            disabled={!selectedInvestigation.isRecurringService}
                                            value={selectedInvestigation.recurringIntervalUnitName || undefined}
                                            placeholder="Unit"
                                            options={recurringFrequencyOptions}
                                            className="autocomplete-custom w-100 inputheight41"
                                            onChange={onChangeRecurringIntervalUnit}
                                        />
                                    </div>
                                    <AutoComplete
                                        allowClear
                                        disabled={!selectedInvestigation.isRecurringService}
                                        value={selectedInvestigation.recurringDuration || ""}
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
                            <Input.TextArea value={selectedIndex != null && investigationData[selectedIndex].note} placeholder="Enter any specific details here" className="textareaPlaceholder" rows={3} onChange={onChangeInputNoteChild} />
                        </div>
                    </div>

                </>
            )
        );
    }, [
        investigationData,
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
        selectedIndex,
    ]);

    return (
        <>
            <Card bordered={false} className="search-modalCard h-100">
                <TabSearchHeader
                    placeholder="Search Lab Investigation"
                    searchQuery={searchChildQuery}
                    onSearchParent={onSearchParent}
                    disabled={investigationData.length > 0 ? false : true}
                    onClose={onClose}
                    onDone={handleDone} />
                <div className="modalcard-body">
                    <Row gutter={0} className="h-100">
                        <Col md={14}>
                            <div className="bg-white h-100 p-14">
                                {investigationData.length > 0 && !searchChildQuery && (
                                    <>
                                        <div className="title2">
                                            Added
                                        </div>
                                        <div className="d-flex flex-wrap">
                                            <span ref={tourRef} className='pt-3'>
                                                {TABLE_INVESTIGATION}
                                            </span>
                                            {/* <Tour placement="rightTop" closeIcon={false} open={tourOpen} steps={steps} onClose={onTourHandle} /> */}
                                        </div>
                                    </>
                                )}
                                {ddxOptionsList?.length > 0 && <div className="d-flex" style={{ padding: "20px 0" }}>
                                    <div>
                                        <img
                                            style={{ backgroundColor: "#22003C", borderRadius: "10px 10px 0px" }}
                                            className="me-3"
                                            src={apexAI}
                                            alt="apex-AI"
                                        />
                                    </div>
                                    <div
                                    className="d-flex flex-column"
                                    style={{
                                        background: "rgba(119, 66, 254, 0.08)",
                                        borderRadius: 12,
                                        padding: "17px 20px",
                                        width: "100%",
                                    }}
                                    >
                                        <>
                                            <div style={{ fontSize: 16, fontWeight: 500 }}>
                                                Suggested Tests
                                            </div>
                                            <span className="ddx-ready-txt">These are suggested tests with added diagnosis. Tap to add to EMR</span>
                                            <div
                                                className="d-flex align-items-center"
                                                style={{ padding: "15px 8px 0 8px", flexWrap: "wrap", gap: 16 }}
                                            >
                                                {ddxOptionsList?.filter(e => ![...investigationData.map(e1 => e1.investigation_name)].includes(e.investigation_name))?.map((item) => (
                                                <Button
                                                    type="button"
                                                    className="btn-41 btn ant-btn-text btn-input d-flex align-items-center justify-content-between test-name-btn"
                                                    onClick={() => {
                                                        onSelectParent({ ...item });
                                                        window.Moengage.track_event("TP_CDSS_addtoRx", {
                                                            clinic_name: getClinicName(profile?.hospital_data),
                                                            doctor_id: profile?.doctor_unique_id,
                                                            patient_number: patient_data?.pm_contact_no,
                                                            patient_id: patient_data?.patient_unique_id,
                                                            field: "apexDDx",
                                                        });
                                                    }}
                                                >
                                                    <span className="ddx-btn">
                                                        {item?.investigation_name}
                                                    </span>
                                                </Button>
                                                ))}
                                            </div>
                                        </>
                                    </div>
                                </div>}
                                <div>
                                    <div className="title2">
                                        {searchChildQuery.length > 0 ? 'Search Results' : 'Frequently Used'}
                                    </div>
                                    <div className="mt-3 d-flex flex-wrap">
                                        {searchChildQuery.length > 0 ? (
                                            childSearchOptions.length > 0 &&
                                            childSearchOptions.filter(e => ![...investigationData.map(e1 => e1.investigation_name)].includes(e.value)).map((item, i) => {
                                                return (
                                                    <div className="position-relative">
                                                        {/* i === childSearchOptions.length - 1 ? ( */}
                                                        {JSON.parse(item.key).change === 1 ? (
                                                            <Button
                                                                key={i}
                                                                type="text"
                                                                className="btn btn-primary2 chips-custom mb-14 chips-addCustom chips-height"
                                                                onClick={() => onSelectParent({ ...JSON.parse(item.key) })}>
                                                                "{item.value}" <i className="icon-Add mx-2 fs-6"></i> <a className="fw-medium text-decoration-underline text-primary"> Add Custom</a>
                                                            </Button>
                                                        ) : (
                                                            <Button
                                                                key={i}
                                                                type="text"
                                                                style={{ width: item.value.length > 26 && '250px' }}
                                                                className={`${item.value.length > 26 && 'chips-custom-break'} btn btn-primary2 chips-custom mb-14 me-14`}
                                                                onClick={() => onSelectParent({ ...JSON.parse(item.key) })}>
                                                                {item.value}
                                                            </Button>
                                                        )}
                                                        {(JSON.parse(item.key)?.hm_type === 1 && JSON.parse(item.key)?.um_id === 1) && <span className="position-absolute align-items-center small fs-12-1 d-inline-flex justify-content-center rounded-circle text-white" style={{width: 18, height: 18, background: '#c44ea2', right: 6, top: -6}}>Z</span>}
                                                    </div>
                                                )
                                            })
                                        ) : (
                                            parentOptionsList.length > 0 &&
                                            parentOptionsList.filter(e => ![...investigationData.map(e1 => e1.investigation_name)].includes(e.investigation_name)).map((item, i) => {
                                                return (
                                                    <div className="position-relative">
                                                        <Button key={i} type="text" style={{ width: item.investigation_name.length > 26 && '250px' }} className={`${item.investigation_name.length > 26 && 'chips-custom-break'} btn btn-primary2 chips-custom mb-14 me-14`} onClick={() => onSelectParent({ ...item, unique_id: uuidv4() })}>{item.investigation_name}</Button>
                                                        {(item?.hm_type === 1 && item?.um_id === 0) && <span className="position-absolute align-items-center small fs-12-1 lh-1 d-inline-flex justify-content-center rounded-circle text-white" style={{width: 18, height: 18, background: '#c44ea2', right: 6, top: -6}}>Z</span>}
                                                    </div>
                                                )
                                            })
                                        )}
                                    </div>
                                </div>
                            </div>
                        </Col>
                        <Col md={10}>
                            {CHILD_DRAWER_DATA}
                        </Col>
                    </Row>
                </div>
            </Card>
        </>
    );
}

export default React.memo(TabInvestigationSearch);
