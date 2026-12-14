import React, { useEffect, useState } from "react";
import { message, Spin } from "antd";
import { Button, InputBox, TPIcon, TPLibraryIcon, Tabs, TabsList, TabsTrigger, TabsContent, Tooltip } from "@dhspl-tatvacare/tesseract-ui";
import IpdPageHeader from "../presentation/IpdPageHeader";
import IpdEmptyState from "../presentation/IpdEmptyState";
import styles from "../presentation/IpdDischargeConfig.module.scss";
import ApiIpdService from "../../../api/services/ipd/ipdService";
import usePermission from "../../../hooks/usePermission";
import { IPD_PRIVILEGES } from "../../../utils/genxPrivileges";


const CONFIG = [
  {
    key: "dischargeType",
    title: "Discharge Type",
    icon: "category",
    help: "Options shown in the Discharge Type dropdown (e.g. Regular, Daycare).",
  },
  {
    key: "dischargeReason",
    title: "Discharge Reason",
    icon: "message-question",
    help: "Reasons a patient can be discharged for.",
  },
  {
    key: "dischargePriority",
    title: "Discharge Priority",
    icon: "flag",
    help: "Priority levels used while planning a discharge.",
  },
];

const getValues = (response) =>
  response?.values || response?.data?.values || response?.data || response || [];

// Each configured value is a { code, label } pair. Normalise loosely so older/plain-string
// payloads still render in the editor.
const normalizeRow = (value) => {
  if (value && typeof value === "object") {
    return {
      code: value.code ?? "",
      label: value.label ?? value.name ?? value.value ?? "",
    };
  }
  const text = String(value ?? "");
  return { code: text, label: text };
};

// Derive a stable code from the label when the user leaves it blank.
const codeFromLabel = (label) =>
  String(label || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const DischargeLookupConfig = () => {
  const canEdit = usePermission(IPD_PRIVILEGES.LOOKUP_EDIT);
  const [activeTab, setActiveTab] = useState("dischargeType");
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [rowsByKey, setRowsByKey] = useState({});

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      CONFIG.map(async ({ key }) => {
        const response = await ApiIpdService.getMastersConfig(key);
        const values = getValues(response);
        return [key, (Array.isArray(values) ? values : []).map(normalizeRow)];
      })
    )
      .then((entries) => {
        if (cancelled) return;
        setRowsByKey(Object.fromEntries(entries));
      })
      .catch(() => {
        if (!cancelled) message.warning("Unable to load configuration");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateRow = (key, index, field, value) => {
    setRowsByKey((prev) => ({
      ...prev,
      [key]: prev[key].map((row, i) =>
        i === index ? { ...row, [field]: value } : row
      ),
    }));
  };

  const addRow = (key) => {
    setRowsByKey((prev) => ({
      ...prev,
      [key]: [...(prev[key] || []), { code: "", label: "" }],
    }));
  };

  const removeRow = (key, index) => {
    setRowsByKey((prev) => ({
      ...prev,
      [key]: prev[key].filter((_, i) => i !== index),
    }));
  };

  const saveKey = async (key) => {
    const values = (rowsByKey[key] || [])
      .map((row) => ({
        code: (row.code || "").trim() || codeFromLabel(row.label),
        label: (row.label || "").trim(),
      }))
      .filter((row) => row.label && row.code);

    setSavingKey(key);
    try {
      await ApiIpdService.updateMastersConfig({ key, data: { values } });
      message.success("Configuration saved");
    } catch (error) {
      message.warning(error?.message || "Unable to save configuration");
    } finally {
      setSavingKey("");
    }
  };

  if (!canEdit) return null;

  return (
    <div data-ipd-discharge-config="" className={styles.page}>
      <IpdPageHeader title="Discharge Configuration" />
      <section className={styles.card} aria-label="Discharge dropdown configuration">
        <Tabs value={activeTab} onValueChange={setActiveTab} size="md" variant="line">
          <div className={styles.tabs}><TabsList aria-label="Configuration category">
            {/* Icon + count tabs, the same line Tabs as Tatva Pendant and Billing (owner, 09-Dec-2026). */}
            {CONFIG.map(({ key, title, icon }) => (
              <TabsTrigger
                key={key}
                value={key}
                leftIcon={<TPLibraryIcon name={icon} variant={activeTab === key ? "bulk" : "linear"} size={16} />}
                tag={loading ? undefined : String((rowsByKey[key] || []).length)}
                tagTone="neutral"
              >
                {title}
              </TabsTrigger>
            ))}
          </TabsList></div>
          {CONFIG.map(({ key, title, help }) => {
            const rows = rowsByKey[key] || [];
            return <TabsContent key={key} value={key}>
              <div className={styles.panel}>
                <div className={styles.toolbar}>
                  <div className={styles.heading}>
                    <h2>{title}</h2>
                    <Tooltip side="bottom" content={`${help} Each option has a code (stored value) and a label (shown to users). A blank code is made from the label.`}>
                      <Button size="sm" square variant="ghost" theme="neutral" aria-label={`About ${title}`} icon={<TPIcon name="essential:info-circle" size={18} />} />
                    </Tooltip>
                  </div>
                  <Button size="sm" variant="tonal" theme="primary" disabled={loading} icon={<TPIcon name="essential:add" size={16} />} onClick={() => addRow(key)}>Add option</Button>
                </div>
                <div className={styles.scroll}>
                  {loading ? <div className={styles.empty}><Spin tip="Loading configuration..." /></div> : <table className={styles.table}>
                    <thead><tr><th scope="col">Code</th><th scope="col">Label<span className={styles.required} aria-hidden="true"> *</span></th><th scope="col">Action</th></tr></thead>
                    <tbody>{rows.length ? rows.map((row, index) => <tr key={index}>
                      <td><InputBox size="sm" fullWidth aria-label={`${title} code ${index + 1}`} placeholder="CODE" value={row.code} onChange={(event) => updateRow(key, index, "code", event.target.value)} /></td>
                      <td><InputBox size="sm" fullWidth aria-required="true" aria-label={`${title} label ${index + 1}`} placeholder="Label shown to the user" value={row.label} onChange={(event) => updateRow(key, index, "label", event.target.value)} /></td>
                      <td><Button size="sm" square variant="ghost" theme="neutral" title="Remove option" className={styles.remove} aria-label={`Remove option ${index + 1}`} icon={<TPIcon name="trash" size={18} />} onClick={() => removeRow(key, index)} /></td>
                    </tr>) : <tr><td colSpan={3}><IpdEmptyState icon="settings:setting" title="No options yet" /></td></tr>}</tbody>
                  </table>}
                </div>
                <footer className={styles.footer}><span>{rows.length} {rows.length === 1 ? "option" : "options"}</span><Button size="sm" variant="solid" theme="primary" disabled={loading} loading={savingKey === key} onClick={() => saveKey(key)}>Save</Button></footer>
              </div>
            </TabsContent>;
          })}
        </Tabs>
      </section>
    </div>
  );
};

export default DischargeLookupConfig;
