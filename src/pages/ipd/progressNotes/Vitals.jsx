import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons } from "../../../assets/images/assessmentIcons/index";
import useVitalsController from "./useVitalsController";

const UnitInput = createRemoteComponent("UnitInput");

const Vitals = (props) => {
  // Behaviour (redux read, per-vital change) lives in useVitalsController.
  const { isEditable, sectionData, vitals, hasAnyVitalValue, handleVitalsValue } =
    useVitalsController(props);

  const VitalDisplay = ({ label, value, unit, suffix }) => (
    <span>
      <span className="vital-label">{label}:</span> {value}
      {suffix || unit}
    </span>
  );

  const renderReadOnlyVitals = () => {
    const vitalComponents = sectionData?.children
      ?.filter((config) => vitals?.[config.id] && config.enabled)
      ?.map((config) => (
        <VitalDisplay
          label={config?.label || config?.title || config?.id}
          value={vitals[config.id]}
          unit={config?.unit}
          suffix={config?.suffix}
        />
      ));

    return (
      <div className="ipdaf-vitals-readonly">
        {vitalComponents?.map((component, i) => (
          <React.Fragment key={i}>
            {i > 0 && <span className="separator">|</span>}
            {component}
          </React.Fragment>
        ))}
      </div>
    );
  };

  const renderEditableVitals = () => {
    return (
      <div className="ipdpn-vitals-container">
        {sectionData?.children
          ?.filter((config) => config.enabled)
          ?.map((config) => {
            const {
              children: _omitChildren,
              dangerouslySetInnerHTML: _omitDsi,
              ...configProps
            } = config || {};
            return (
              <div className="input-container" key={config.id}>
                <UnitInput
                  key={config.id}
                  containerStyle={{ marginBottom: "20px" }}
                  onChange={(e) => handleVitalsValue(e, config.id)}
                  value={vitals?.[config.id]}
                  type="text"
                  inputMode="text"
                  label={config.label}
                  unit={config.unit}
                  {...configProps}
                />
              </div>
            );
          })}
      </div>
    );
  };

  // Return null if no vital values exist and component is not in edit mode
  if (!isEditable && !hasAnyVitalValue) {
    return null;
  }

  return (
    <div className={`ipdpn-vitals-main-container ${!isEditable ? 'ipdaf-vitals-main-container-readonly' : ''}`}>
      <div className="ipdaf-vitals-header">
        <img src={defaultIcons[`${sectionData?.id}Pc`]} alt="vitals" />
        <div>{sectionData?.title || "Vitals"}</div>
      </div>
      {isEditable ? renderEditableVitals() : renderReadOnlyVitals()}
    </div>
  );
};

export default Vitals;
