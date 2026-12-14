import React, { useEffect, useMemo, useRef, useState } from "react";
import { Select, Switch, Checkbox, Spin } from "antd";
import ApiAppointments from "../../api/services/ApiAppointments";
import "./ParentLinkSection.css";

/**
 * Parent Link on Add / Edit Patient (hospitals in PARENT_LINK_BUSINESS_IDS).
 * Mother / father from gender; "Other" needs a manual pick. Linked via
 * Pm-Abha /patient-relation/link after save (PatientForm.onFinish).
 *
 * value: { enabled, parents: [{ patient_unique_id, name, gender, age, phone, pid, relation, manual }], isNewborn, birthOrder }
 */

export const EMPTY_PARENT_LINK = { enabled: false, parents: [], isNewborn: true, birthOrder: "" };

export const relationFromGender = (gender) => {
  const g = String(gender || "").trim().toLowerCase();
  if (g === "female" || g === "f") return "mother";
  if (g === "male" || g === "m") return "father";
  return null;
};

const label = (relation) => (relation === "mother" ? "Mother" : "Father");
const initials = (name) =>
  String(name || "")
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const toParent = (p) => {
  const id = p?.patient_unique_id == null ? "" : String(p.patient_unique_id).trim();
  if (!id || id === "undefined" || id === "null") return null;
  return {
    patient_unique_id: id,
    name: p.pm_fullname || [p.pm_first_name, p.pm_last_name].filter(Boolean).join(" "),
    gender: p.pm_gender || "",
    age: p.ageYears,
    phone: p.pm_contact_no || "",
    pid: p.pm_pid || "",
    relation: relationFromGender(p.pm_gender),
    manual: false,
  };
};

function ParentLinkSection({ value, onChange }) {
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const latestQuery = useRef("");

  const set = (patch) => onChange({ ...value, ...patch });
  const taken = useMemo(
    () => new Set(value.parents.filter((p) => p.relation).map((p) => p.relation)),
    [value.parents]
  );
  const full = (taken.has("mother") && taken.has("father")) || value.parents.length >= 2;

  // Same API as Create Admission's patient search, called directly so the
  // shared appointments `patients` list is not overwritten.
  useEffect(() => {
    const q = query.trim();
    latestQuery.current = q;
    if (!q) {
      setResults([]);
      return undefined;
    }
    const timeOutId = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await ApiAppointments.searchPatients(q, "");
        if (latestQuery.current === q) setResults(res?.status ? res.data || [] : []);
      } catch {
        if (latestQuery.current === q) setResults([]);
      } finally {
        if (latestQuery.current === q) setSearching(false);
      }
    }, 500);
    return () => clearTimeout(timeOutId);
  }, [query]);

  const options = results
    .map((p) => {
      const parent = toParent(p);
      if (!parent) return null;
      const picked = value.parents.some((x) => x.patient_unique_id === parent.patient_unique_id);
      const blocked = parent.relation && taken.has(parent.relation);
      const note = picked
        ? "Selected"
        : blocked
        ? `${label(parent.relation)} already selected`
        : parent.relation
        ? `as ${label(parent.relation)}`
        : "choose relation";
      return {
        value: parent.patient_unique_id,
        disabled: picked || !!blocked,
        parent,
        label: (
          <div className="d-flex justify-content-between">
            <span>
              {parent.name}{" "}
              <small className="text-muted">
                · {parent.gender || "Other"}
                {parent.age !== undefined && parent.age !== null ? `, ${parent.age} Y` : ""} · {parent.phone}
              </small>
            </span>
            <small className="text-muted">{note}</small>
          </div>
        ),
      };
    })
    .filter(Boolean);

  const onPick = (id, option) => {
    setQuery("");
    setResults([]);
    if (!option?.parent?.patient_unique_id) return;
    set({ parents: [...value.parents, option.parent] });
  };

  const removeParent = (id) => set({ parents: value.parents.filter((p) => p.patient_unique_id !== id) });

  const chooseRelation = (id, relation) =>
    set({
      parents: value.parents.map((p) => (p.patient_unique_id === id ? { ...p, relation, manual: true } : p)),
    });

  return (
    <div className="parent-link-section">
      <div className="d-flex justify-content-between align-items-center">
        <div>
          <div className="title">Parent Link</div>
          <div className="parent-link-sub">Is this patient the child of an existing patient? (e.g. a newborn baby)</div>
        </div>
        <Switch checked={value.enabled} onChange={(enabled) => set({ enabled })} />
      </div>

      {value.enabled && (
        <div className="mt-3">
          <div className="parent-link-label">
            Parent(s) <span className="text-danger">*</span>
          </div>
          {!full ? (
            <Select
              className="w-100 parent-link-search"
              showSearch
              value={null}
              placeholder="Search parent by name / mobile / PID"
              filterOption={false}
              searchValue={query}
              onSearch={setQuery}
              onSelect={onPick}
              notFoundContent={searching ? <Spin size="small" /> : query.trim() ? "No patient found" : null}
              options={options}
            />
          ) : (
            <div className="parent-link-hint">Two parents are selected.</div>
          )}
          <div className="parent-link-hint">
            Search mothers and fathers in one box. Mother / Father is set from the parent's gender (max 1 mother + 1 father).
          </div>

          <div className="parent-link-list">
            {value.parents.map((p) => {
              const cls = p.relation === "mother" ? "m" : p.relation === "father" ? "f" : "o";
              const freeRelations = ["mother", "father"].filter((r) => !taken.has(r));
              return (
                <div key={p.patient_unique_id} className={`parent-link-card ${p.relation ? "" : "pending"}`}>
                  <div className={`parent-link-avatar ${cls}`}>{initials(p.name)}</div>
                  <div className="parent-link-meta">
                    <b>{p.name}</b>
                    <span>
                      {p.relation || p.manual
                        ? [p.gender, p.age !== undefined && p.age !== null ? `${p.age} Y` : null, p.phone, p.pid ? `PID ${p.pid}` : null]
                            .filter(Boolean)
                            .join(" · ")
                        : 'Gender is "Other": choose the relation'}
                    </span>
                  </div>
                  {p.relation ? (
                    <span className={`parent-link-rel ${cls}`}>{label(p.relation)}</span>
                  ) : (
                    freeRelations.map((r) => (
                      <button
                        key={r}
                        type="button"
                        className="btn btn-primary3 btn-sm px-2"
                        onClick={() => chooseRelation(p.patient_unique_id, r)}
                      >
                        as {label(r)}
                      </button>
                    ))
                  )}
                  <button type="button" className="parent-link-x" title="Remove" onClick={() => removeParent(p.patient_unique_id)}>
                    ×
                  </button>
                </div>
              );
            })}
          </div>

          <div className="row mt-3 align-items-center">
            <div className="col-sm-6">
              <Checkbox checked={value.isNewborn} onChange={(e) => set({ isNewborn: e.target.checked })}>
                Newborn
              </Checkbox>
              <div className="parent-link-hint">Child still claims on the parent's card (no own PMJAY ID).</div>
            </div>
            <div className="col-sm-6">
              <div className="parent-link-label">Birth Order</div>
              <Select
                className="w-100"
                value={value.birthOrder}
                onChange={(birthOrder) => set({ birthOrder })}
                options={[
                  { value: "", label: "Auto (decided by backend)" },
                  { value: "1", label: "1" },
                  { value: "2", label: "2" },
                  { value: "3", label: "3" },
                ]}
              />
              <div className="parent-link-hint">For twins use 1 / 2</div>
            </div>
          </div>

          <div className="parent-link-info">
            The link is saved in a separate call after the patient is saved. If linking fails, the patient is still saved — open Edit
            Patient and use Parent Link to try again.
          </div>
        </div>
      )}
    </div>
  );
}

export default ParentLinkSection;
