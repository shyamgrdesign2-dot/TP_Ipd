import React, { useState } from "react";
import { useSelector } from "react-redux";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons } from "../../../assets/images/icons/index.js";
import SurgeryTeam from "./components/SurgeryTeam";
import SurgeryDetails from "./components/SurgeryDetails";
import IntraOperativeNotes from "./IntraOperativeNotes.jsx";
import OperativeNotes from "./OperativeNotes.jsx";
import PostOperativeNotes from "./PostOperativeNotes.jsx";
import FilledByCards from "./components/FilledByCards.jsx";
import IpdCustomModule from "../components/IpdCustomModule.jsx";
import {
  convertSurgeryDataToDisplayFormat,
  groupIpdCustomModulesById,
  isEmptyRichText,
} from "../../../utils/utils.js";
import "./otNotesTimeline.scss";

const RichTextEditor = createRemoteComponent("RichTextEditor");

// Readable (preview) body of one OT Notes entry. Used by the OT Notes timeline
// and by the Tab Form digital preview, so both render identically.
const OtNotesReadable = ({ entry, isLiteMode = false }) => {
  const { customization = {} } = useSelector((state) => state.ipd);
  const { otNotes = [] } = customization;
  const updates = entry?.updates;
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="collapsible-wrapper">
      <div
        className={`ot-notes-content ${
          isExpanded || isLiteMode ? "expanded" : "collapsed"
        }`}
      >
        {isLiteMode ? (
          <ul className="ot-notes-content-lite">
            {convertSurgeryDataToDisplayFormat(entry?.otNotes)?.map(
              (item) => {
                if (typeof item.value === "string") {
                  return (
                    <li className="surgery-card__item">
                      <span className="surgery-card__label">
                        {item.key}:
                      </span>{" "}
                      <span className="surgery-card__value">
                        {item.value}
                      </span>
                    </li>
                  );
                }
                if (item.value?.[0]?.children) {
                  if (isEmptyRichText(item.value)) {
                    return null;
                  }
                  return (
                    <li className="surgery-card__item">
                      <div className="d-flex">
                        <span className="surgery-card__label">
                          {item.key}:
                        </span>{" "}
                        <RichTextEditor
                          showActionBtns={false}
                          showAutoFill={false}
                          showMagicPenGif={false}
                          width={"fit-content"}
                          showMicrophone={false}
                          showToolbar={false}
                          readOnly={true}
                          className={
                            "rich-text-editor-container-readonly"
                          }
                          initialValue={item.value}
                        />
                      </div>
                    </li>
                  );
                }
                return null;
              }
            )}
          </ul>
        ) : (
          <>
            {Object.keys(entry?.otNotes || {})?.map((otEntry) => {
              switch (otEntry) {
                case "surgeryDetails":
                  return (
                    <SurgeryDetails
                      key={otEntry}
                      id={otEntry}
                      surgeryDetails={entry?.otNotes?.[otEntry]}
                    />
                  );
                case "surgeryTeam":
                  return (
                    <SurgeryTeam
                      key={otEntry}
                      id={otEntry}
                      surgeryTeam={entry?.otNotes?.[otEntry]}
                    />
                  );
                case "operativeNotes":
                  return (
                    <OperativeNotes
                      key={otEntry}
                      isEditable={false}
                      sectionData={otNotes?.find(
                        (item) => item.id === otEntry
                      )}
                      operativeNotes={entry?.otNotes?.[otEntry]}
                    />
                  );
                case "intraOperativeNotes":
                  return (
                    <IntraOperativeNotes
                      key={otEntry}
                      isEditable={false}
                      id={otEntry}
                      sectionData={otNotes?.find(
                        (item) => item.id === otEntry
                      )}
                      intraOperativeNotes={entry?.otNotes?.[otEntry]}
                    />
                  );
                case "postOperativeNotes":
                  return (
                    <PostOperativeNotes
                      key={otEntry}
                      isEditable={false}
                      id={otEntry}
                      sectionData={otNotes?.find(
                        (item) => item.id === otEntry
                      )}
                      postOperativeNotes={entry?.otNotes?.[otEntry]}
                    />
                  );
                default:
                  return null;
              }
            })}
            {groupIpdCustomModulesById(entry?.otNotes?.customModules)
              ?.filter((module) => !isEmptyRichText(module.content))
              ?.map((customModule) => {
                return (
                  <IpdCustomModule
                    module={customModule}
                    value={customModule.content}
                    isEditable={false}
                    hideBorder
                  />
                );
              })}
            <FilledByCards
              updates={
                updates?.length ? [updates[updates.length - 1]] : []
              }
              createdByRole={entry?.createdByRole}
              createdByName={entry?.createdByName}
              createdAt={entry?.createdAt}
            />
          </>
        )}
      </div>
      {!isLiteMode ? (
        <>
          {!isExpanded && (
            <div className="gradient-overlay">
              <button
                className="view-more-btn"
                onClick={() => setIsExpanded(true)}
              >
                View more
                <img
                  src={defaultIcons.downArrowPcIcon}
                  alt="arrow down"
                  className="arrow-down"
                />
              </button>
            </div>
          )}
          {isExpanded && (
            <button
              className="view-less-btn"
              onClick={() => setIsExpanded(false)}
            >
              View less
              <img
                src={defaultIcons.downArrowPcIcon}
                alt="arrow up"
                className="arrow-up"
              />
            </button>
          )}
        </>
      ) : null}
    </div>
  );
};

export default OtNotesReadable;
