import { Input, Radio, AutoComplete } from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import { useEffect, useMemo, useState } from "react";
import {
  upsertBillItem,
  getBillItemTypes,
  createBillItemType,
  deleteBillItemType,
} from "../../service";
import { Button } from "antd";
import { useSelector } from "react-redux";
import { calculateTotalAmount } from "../../utils/helper";
import {
  getClinic,
  onlyDecimalFormat,
  trackEvent,
} from "../../../../utils/utils";
import CommonModal from "../../../../common/CommonModal";

const ServiceItemPopup = ({
  onCancel,
  editIndex,
  item,
  setDataSource,
  addRow,
  setSearchQuery,
}) => {
  const { advancedSettings } = useSelector((state) => state.billing);
  const [serviceItem, setServiceItem] = useState({
    id: item?.id || item?.masterId,
    name: item?.name,
    type: item?.type,
    price: item?.price || item?.amount,
    discount: item?.discount,
    discountType: item?.discountType || advancedSettings?.defaultDiscountType,
    gst: item?.gst,
  });
  const [billItemTypes, setBillItemTypes] = useState([]);
  const [typeSearch, setTypeSearch] = useState(() =>
    item?.type ? String(item.type) : ""
  );
  const [typesLoading, setTypesLoading] = useState(false);
  const [creatingType, setCreatingType] = useState(false);
  const [deletingTypeId, setDeletingTypeId] = useState(null);

  const { profile } = useSelector((state) => state.doctors);
  const { planDetails } = useSelector((state) => state.subscription);

  useEffect(() => {
    let cancelled = false;
    const loadTypes = async () => {
      setTypesLoading(true);
      const types = await getBillItemTypes();
      if (cancelled) return;

      const nextTypes = Array.isArray(types) ? types : [];
      setBillItemTypes(nextTypes);

      const currentType = item?.type;
      if (!currentType) {
        setTypeSearch("");
        setServiceItem((prev) => ({ ...prev, type: undefined }));
      } else {
        const selected = nextTypes.find(
          (t) => t?.name === currentType || t?.displayName === currentType
        );
        if (selected) {
          setTypeSearch(selected.displayName || selected.name);
          setServiceItem((prev) => ({ ...prev, type: selected.name }));
        } else {
          // Keep the item's own type visible even if not in the fetched list
          setTypeSearch(String(currentType));
          setServiceItem((prev) => ({ ...prev, type: currentType }));
        }
      }
      setTypesLoading(false);
    };
    loadTypes();
    return () => {
      cancelled = true;
    };
  }, [editIndex, item?.type]);

  const handleServiceItem = (key, value) => {
    setServiceItem((prev) => {
      return {
        ...prev,
        [key]: value,
        ...(key === "discountType" && { discount: undefined }),
      };
    });
  };

  const trimmedTypeSearch = typeSearch.trim();
  const canAddCustomType =
    !!trimmedTypeSearch &&
    !(billItemTypes || []).some((type) => {
      const displayName = String(type?.displayName || "").toLowerCase();
      const name = String(type?.name || "").toLowerCase();
      const query = trimmedTypeSearch.toLowerCase();
      return displayName === query || name === query;
    });

  const typeAutoCompleteOptions = useMemo(() => {
    const query = trimmedTypeSearch.toLowerCase();
    const options = (billItemTypes || [])
      .filter((type) => {
        if (!query) return true;
        const displayName = String(type?.displayName || "").toLowerCase();
        const name = String(type?.name || "").toLowerCase();
        return displayName.includes(query) || name.includes(query);
      })
      .map((type) => ({
        value: type?.name,
        label: type?.displayName || type?.name,
        id: type?.id,
        clinicId: type?.clinicId,
      }));

    if (canAddCustomType) {
      options.push({
        value: `__add_custom__:${trimmedTypeSearch}`,
        label: `Add custom "${trimmedTypeSearch}"`,
        isCustom: true,
      });
    }

    return options;
  }, [billItemTypes, trimmedTypeSearch, canAddCustomType]);

  const handleTypeSearch = (value) => {
    setTypeSearch(value);
    setServiceItem((prev) => {
      const matched = (billItemTypes || []).find(
        (type) =>
          type?.name === prev.type &&
          (String(type?.displayName || type?.name).toLowerCase() ===
            value.trim().toLowerCase() ||
            type?.name?.toLowerCase() === value.trim().toLowerCase())
      );
      if (matched) return prev;
      return { ...prev, type: undefined };
    });
  };

  const handleAddCustomType = async (customName) => {
    const nameToCreate = String(customName || trimmedTypeSearch).trim();
    if (!nameToCreate || creatingType) return;
    const alreadyExists = (billItemTypes || []).some((type) => {
      const displayName = String(type?.displayName || "").toLowerCase();
      const name = String(type?.name || "").toLowerCase();
      const query = nameToCreate.toLowerCase();
      return displayName === query || name === query;
    });
    if (alreadyExists) return;

    setCreatingType(true);
    const created = await createBillItemType({ name: nameToCreate });
    const createdName = created?.name || nameToCreate;
    const createdDisplayName = created?.displayName || createdName;
    const refreshed = await getBillItemTypes();
    const nextTypes = Array.isArray(refreshed) ? refreshed : [];
    if (created?.id || created?.name) {
      const exists = nextTypes.some(
        (type) => type?.name === createdName || type?.id === created?.id
      );
      if (!exists) {
        nextTypes.push({
          ...created,
          name: createdName,
          displayName: createdDisplayName,
        });
      }
    }
    setBillItemTypes(nextTypes);
    handleServiceItem("type", createdName);
    setTypeSearch(createdDisplayName);
    setCreatingType(false);
  };

  const handleTypeSelect = (value, option) => {
    if (option?.isCustom) {
      const customName = String(value).replace(/^__add_custom__:/, "");
      handleAddCustomType(customName);
      return;
    }
    handleServiceItem("type", value);
    setTypeSearch(option?.label || value);
  };

  const handleDeleteBillItemType = async (typeId, typeName) => {
    if (!typeId || deletingTypeId) return;
    setDeletingTypeId(typeId);
    try {
      await deleteBillItemType(typeId);
      setBillItemTypes((prev) => prev.filter((type) => type?.id !== typeId));
      setServiceItem((prev) => {
        if (prev.type === typeName) {
          setTypeSearch("");
          return { ...prev, type: undefined };
        }
        return prev;
      });
    } finally {
      setDeletingTypeId(null);
    }
  };

  const isTypeSelected =
    !!serviceItem.type &&
    ((billItemTypes || []).some(
      (type) =>
        type?.name === serviceItem.type ||
        type?.displayName === serviceItem.type
    ) ||
      // Allow saving edited items whose type string is already set
      (editIndex > -1 && !!item?.type && item.type === serviceItem.type));

  const showTypeError =
    !typesLoading &&
    !creatingType &&
    !!trimmedTypeSearch &&
    !isTypeSelected;

  const canSave =
    isTypeSelected &&
    !!String(serviceItem.name || "").trim() &&
    !!serviceItem.price &&
    !creatingType &&
    !typesLoading &&
    !deletingTypeId;

  const addOrEditServieItem = async () => {
    if (editIndex === -1) {
      const clinic = getClinic();
      trackEvent("TP_Billing_Addnewseriviceadd", {
        doctorSpeciality: profile?.dp_name,
        doctorId: profile?.doctor_unique_id,
        doctorContact: profile?.um_contact,
        city: clinic?.hm_city,
        pincode: clinic?.hm_pincode,
        subscriptionStatus: planDetails?.currentPlanStatus,
        type: serviceItem?.type
      });
    }
    serviceItem.totalAmount = calculateTotalAmount(serviceItem);
    handleServiceItem(serviceItem);
    const billItemRes = await upsertBillItem({
      ...serviceItem,
      discount: serviceItem?.discount || undefined,
      gst: serviceItem?.gst || undefined,
    });
    if (billItemRes?.id) {
      setDataSource((prev) => {
        const updatedData = [...prev];
        const updateIndex = editIndex > -1 ? editIndex : item?.index;

        if (updateIndex > -1 && updatedData[updateIndex]) {
          updatedData[updateIndex] = {
            ...billItemRes,
            ...updatedData[updateIndex], // Keep existing values
            masterId: billItemRes?.id,
            quantity: 1,
            name: serviceItem?.name,
            amount: serviceItem?.price,
            discount: serviceItem?.discount,
            discountType: serviceItem?.discountType,
            type: serviceItem?.type,
            gst: serviceItem?.gst,
            totalAmount: serviceItem?.totalAmount,
            createdBy: billItemRes?.createdBy,
          };
          addRow &&
            updateIndex === prev?.length - 1 &&
            updatedData.push({
              masterId: "",
              name: "",
              quantity: "",
              amount: "",
              discount: "",
              discountType: "",
              gst: "",
              totalAmount: "",
              createdBy: "",
            });
        } else {
          // If no valid index, add a new item
          updatedData.push({
            masterId: billItemRes?.id,
            quantity: 1,
            name: serviceItem?.name,
            amount: serviceItem?.price,
            discount: serviceItem?.discount,
            discountType: serviceItem?.discountType,
            type: serviceItem?.type,
            gst: serviceItem?.gst,
            totalAmount: serviceItem?.totalAmount,
            createdBy: billItemRes?.createdBy,
            ...billItemRes,
          });
        }
        return updatedData;
      });
      setSearchQuery && setSearchQuery("");
      onCancel();
    }
  };

  return (
    <div>
      <CommonModal
        isModalOpen={true}
        onCancel={onCancel}
        modalWidth={500}
        title={editIndex === -1 ? "Add New Item" : "Edit Item"}
        modalBody={
          <>
            <div className="d-flex flex-column gap-3">
              <div className="d-flex gap-5 align-items-center">
                <label
                  className="d-flex"
                  style={{ fontWeight: 500, width: 110 }}
                >
                  Name <span className="bdg-danger">*</span>
                </label>
                <Input
                  value={serviceItem.name}
                  style={{ height: 38 }}
                  onChange={(e) => handleServiceItem("name", e.target.value)}
                />
              </div>

              <div className="d-flex gap-5 align-items-start">
                <label
                  className="d-flex"
                  style={{ fontWeight: 500, width: 78, paddingTop: 8 }}
                >
                  Type <span className="bdg-danger">*</span>
                </label>
                <div className="d-flex flex-column" style={{ flex: 1 }}>
                  <AutoComplete
                    value={typeSearch}
                    options={typeAutoCompleteOptions}
                    onSearch={handleTypeSearch}
                    onSelect={handleTypeSelect}
                    defaultActiveFirstOption={false}
                    className="w-100"
                    notFoundContent={null}
                    dropdownMatchSelectWidth
                    optionRender={(option) => {
                      if (option.data?.isCustom) {
                        return (
                          <span style={{ color: "#5452F6", fontWeight: 600 }}>
                            {option.label}
                          </span>
                        );
                      }

                      const isDeletable = Number(option.data?.clinicId) !== 0;

                      return (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            width: "100%",
                            gap: 8,
                          }}
                        >
                          <span>{option.label}</span>
                          {isDeletable && (
                            <DeleteOutlined
                              style={{
                                color:
                                  deletingTypeId === option.data?.id
                                    ? "#98A2B3"
                                    : "#667085",
                                fontSize: 14,
                                flexShrink: 0,
                              }}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                handleDeleteBillItemType(
                                  option.data?.id,
                                  option.value
                                );
                              }}
                            />
                          )}
                        </div>
                      );
                    }}
                  >
                    <Input
                      placeholder="Search type"
                      status={showTypeError ? "error" : undefined}
                      style={{ height: 38 }}
                      disabled={
                        typesLoading || creatingType || !!deletingTypeId
                      }
                    />
                  </AutoComplete>
                  {showTypeError && (
                    <span
                      style={{ color: "#ff4d4f", fontSize: 12, marginTop: 4 }}
                    >
                      Please select a type from the list or add a custom type
                    </span>
                  )}
                </div>
              </div>

              <div className="d-flex gap-5 align-items-center">
                <label
                  className="d-flex"
                  style={{ fontWeight: 500, width: 110 }}
                >
                  Price/Unit <span className="bdg-danger">*</span>
                </label>
                <Input
                  value={serviceItem.price}
                  inputMode="decimal"
                  onChange={(e) => {
                    const price = onlyDecimalFormat(e.target.value);
                    if (price <= 1000000000) {
                      handleServiceItem("price", price);
                    }
                  }}
                  style={{ height: 38 }}
                  prefix={<i style={{ fontSize: 14 }}>₹</i>}
                />
              </div>

              <div className="d-flex gap-5 align-items-center">
                <label
                  className="d-flex"
                  style={{ fontWeight: 500, width: 110 }}
                >
                  Discount
                </label>
                <Input
                  value={serviceItem.discount}
                  inputMode="decimal"
                  onChange={(e) => {
                    const discount = onlyDecimalFormat(e.target.value);
                    if (
                      (serviceItem.discountType === "percentage" &&
                        discount <= 100) ||
                      (serviceItem.discountType === "flat" &&
                        Number(discount) <= Number(serviceItem.price))
                    ) {
                      handleServiceItem(
                        "discount",
                        discount ? discount : undefined
                      );
                    }
                  }}
                  style={{ height: 38 }}
                />
                <div
                  style={{ position: "absolute", right: "35px", zIndex: 10 }}
                >
                  <Radio.Group
                    value={serviceItem.discountType}
                    style={{ display: "flex", width: "60px" }}
                    onChange={(e) =>
                      handleServiceItem("discountType", e.target.value)
                    }
                  >
                    <Radio.Button
                      value={"percentage"}
                      style={{
                        width: "50%",
                        height: "23px",
                      }}
                      className="custom-radio-button d-flex align-items-center justify-content-center"
                    >
                      %
                    </Radio.Button>
                    <Radio.Button
                      value={"flat"}
                      style={{
                        width: "50%",
                        height: "23px",
                      }}
                      className="custom-radio-button  d-flex align-items-center justify-content-center"
                    >
                      ₹
                    </Radio.Button>
                  </Radio.Group>
                </div>
              </div>

              <div className="d-flex gap-5 align-items-center">
                <label
                  className="d-flex"
                  style={{ fontWeight: 500, width: 110 }}
                >
                  GST
                </label>
                <Input
                  value={serviceItem.gst}
                  inputMode="decimal"
                  onChange={(e) => {
                    const value = onlyDecimalFormat(e.target.value);
                    handleServiceItem(
                      "gst",
                      value > 100 ? serviceItem.gst : value ? value : undefined
                    );
                  }}
                  style={{ height: 38 }}
                  suffix={
                    <i style={{ fontFamily: "Roboto", fontSize: 14 }}>%</i>
                  }
                />
              </div>
            </div>

            <div className="mt-4">
              <div className="d-flex align-items-center mt-2 justify-content-end">
                <div
                  onClick={onCancel}
                  className="me-4 text-decoration-underline btn p-0 text-main"
                >
                  {"Cancel"}
                </div>
                <Button
                  onClick={addOrEditServieItem}
                  className="lh-lg btn btn-primary3 btn-41 px-4"
                  disabled={!canSave}
                >
                  <span>{editIndex === -1 ? "Add" : "Save"}</span>
                </Button>
              </div>
            </div>
          </>
        }
      />
    </div>
  );
};

export default ServiceItemPopup;
