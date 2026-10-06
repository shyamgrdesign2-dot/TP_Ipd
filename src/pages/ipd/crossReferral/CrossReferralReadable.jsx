import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons as newIcons } from "../../../assets/images/indices";
import { defaultIcons } from "../../../assets/images/icons/index.js";
import {
  getTokenData,
  groupIpdCustomModulesById,
  isEmptyRichText,
} from "../../../utils/utils.js";
import { IPD } from "../../../utils/locale.js";
import ReferralInformationView from "./ReferralInformationView.jsx";
import IpdCustomModule from "../components/IpdCustomModule.jsx";
import "./styles.scss";

const RichTextEditor = createRemoteComponent("RichTextEditor");
const GenericCard = createRemoteComponent("GenericCard");

const renderConsultantNotes = (
  readOnly,
  onAddConsultantNotes,
  onCancel,
  consultantNotes,
  _id,
  consultantNoteIndex,
  fullData,
  isCurrentDoctorReferee,
  isCancelled,
) => {
  return (
    <div className="ipdcrt-section-container">
      <div className="heading">
        <div className="left-section">
          <img src={newIcons.consultantNotesDataDark} alt="x" />
          <span>Consultant Notes</span>
        </div>
        {!readOnly && isCurrentDoctorReferee && !isCancelled ? (
          <div className="right-section">
            <img
              className="medical-progress__content-calendar-icon"
              style={{ fill: "#581C87", cursor: "pointer" }}
              src={defaultIcons.editDarkIcon}
              alt="Edit"
              onClick={() =>
                onAddConsultantNotes(
                  consultantNotes,
                  _id,
                  consultantNoteIndex,
                  fullData,
                )
              }
              title="Edit this date's cross referral"
            />
            <img
              className="medical-progress__content-calendar-icon"
              style={{ fill: "#581C87", cursor: "pointer" }}
              src={defaultIcons.deleteIconBlue}
              alt="Cancel"
              onClick={() => onCancel?.(_id)}
              title="Cancel this cross referral"
            />
          </div>
        ) : null}
      </div>
      <ul className="">
        {IPD.DEFAULT_CROSS_REFERRAL_FORM_STRUCTURE_VIEW_DETAILS?.find(
          (item) => item.id !== "referralInformation" && item.enabled,
        )?.children?.map((item) => {
          if (
            item.id !== "additionalRemarksAndFollowUp" &&
            isEmptyRichText(consultantNotes[item.id]) &&
            item.enabled
          ) {
            return null;
          }
          const value =
            item.id === "additionalRemarksAndFollowUp"
              ? consultantNotes["additionalRemarks"]
              : consultantNotes[item.id];
          if (item.id === "additionalRemarksAndFollowUp") {
            return (
              <>
                {item.children.map((child) => {
                  if (child.id === "followUp" && consultantNotes[child.id]) {
                    return (
                      <div className="surgery-card__item__padding">
                        <div className="d-flex align-items-center gap-1">
                          <img src={newIcons[`${item.id}Pc`]} alt="notepad" />
                          <div className="surgery-card__label">
                            {child.title}
                          </div>
                        </div>
                        {/* <img className src={defaultIcons.}> */}
                        <div className="">
                          <span className="surgery-card__label">
                            {consultantNotes[child.id]}
                          </span>
                        </div>
                      </div>
                    );
                  }
                  if (isEmptyRichText(consultantNotes[child.id])) return null;
                  return (
                    <div className="surgery-card__item__padding">
                      <div>
                        <div className="d-flex align-items-center gap-1">
                          <img
                            src={newIcons.additionalRemarksAndFollowUpPc}
                            alt="notepad"
                          />
                          <div className="surgery-card__label">
                            {child.title}
                          </div>{" "}
                        </div>
                        <RichTextEditor
                          showActionBtns={false}
                          showAutoFill={false}
                          showMagicPenGif={false}
                          showMicrophone={false}
                          showToolbar={false}
                          readOnly={true}
                          className={"rich-text-editor-container-readonly"}
                          initialValue={consultantNotes[child.id]}
                        />
                      </div>
                    </div>
                  );
                })}
              </>
            );
          }
          if (isEmptyRichText(value)) return null;
          return (
            <div className="surgery-card__item__padding">
              <div>
                <div className="d-flex align-items-center gap-1">
                  <img src={newIcons[`${item.id}Pc`]} alt="notepad" />
                  <div className="surgery-card__label">{item.title}</div>{" "}
                </div>
                <RichTextEditor
                  showActionBtns={false}
                  showAutoFill={false}
                  showMagicPenGif={false}
                  showMicrophone={false}
                  showToolbar={false}
                  readOnly={true}
                  className={"rich-text-editor-container-readonly"}
                  initialValue={value}
                />
              </div>
            </div>
          );
        })}
      </ul>
    </div>
  );
};

// Readable (preview) body of one Cross Referral entry. Used by the Cross Referral
// timeline and by the Tab Form digital preview (readOnly: no edit/cancel/add CTAs).
const CrossReferralReadable = ({
  entry,
  readOnly = false,
  onCancel,
  onAddConsultantNotes = () => {},
}) => {
  const { user_id } = getTokenData() || {};
  const isExpanded = true;
  const { relativesInformed: { informedByDoctor } = {}, referringTo } =
    entry?.crossReferral?.["referralInformation"] || {};
  const isCurrentDoctorReferee = user_id === referringTo?.id;
  const isCancelled = entry?.cancel;
  return (
    <div className="collapsible-wrapper">
      <div
        className={`cross-referral-content ${
          isExpanded ? "expanded" : "collapsed"
        }`}
      >
        {Object.keys(entry?.crossReferral || {})?.map((crossReferralEntry) => {
          switch (crossReferralEntry) {
            case "referralInformation":
              return (
                <ReferralInformationView
                  isCurrentDoctorReferee={isCurrentDoctorReferee}
                  data={entry?.crossReferral[crossReferralEntry]}
                  uniqueId={entry?._id}
                  isEditable={
                    !readOnly &&
                    !entry?.crossReferral["consultantNotes"]?.length > 0 &&
                    !isCancelled
                  }
                  handleCancelIconClick={onCancel}
                  isCancelled={isCancelled}
                />
              );
            case "consultantNotes":
              return (
                <div className="ipdf-all-consultant-notes-container">
                  {entry?.crossReferral[crossReferralEntry]?.map(
                    (consultantNote, consultantNoteIndex) => {
                      return (
                        <div className="ipdf-consultant-note-container">
                          {renderConsultantNotes(
                            readOnly,
                            onAddConsultantNotes,
                            onCancel,
                            consultantNote,
                            entry?._id,
                            consultantNoteIndex,
                            entry?.crossReferral,
                            isCurrentDoctorReferee,
                            isCancelled,
                          )}
                        </div>
                      );
                    },
                  )}
                  {!readOnly && isCurrentDoctorReferee && !isCancelled && (
                    // {true && (
                    <div
                      onClick={() =>
                        onAddConsultantNotes(
                          entry?.crossReferral["referralInformation"],
                          entry?._id,
                          entry?.crossReferral[crossReferralEntry]?.length,
                          entry?.crossReferral,
                        )
                      }
                    >
                      <GenericCard
                        icon={defaultIcons.plusIconColoured}
                        title={"Add Consultant Notes"}
                      ></GenericCard>
                    </div>
                  )}
                </div>
              );
            case "customModules":
              return groupIpdCustomModulesById(
                entry?.crossReferral[crossReferralEntry],
              )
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
                });
            default:
              return null;
          }
        })}
        {!readOnly && !isCurrentDoctorReferee && !isCancelled && (
          <div className="empty-consultant-notes-section">
            <div className="dot">
              <div></div>
            </div>
            <span>Referred Doctor's Consultation Notes yet to be filled</span>
          </div>
        )}
        {!readOnly &&
          isCurrentDoctorReferee &&
          !entry?.crossReferral["consultantNotes"] &&
          !isCancelled && (
            <div
              onClick={() =>
                onAddConsultantNotes(
                  entry?.crossReferral["referralInformation"],
                  entry?._id,
                  0,
                  entry?.crossReferral,
                )
              }
            >
              <GenericCard
                icon={defaultIcons.plusIconColoured}
                title={"Add Consultant Notes"}
              ></GenericCard>
            </div>
          )}
      </div>
    </div>
  );
};

export default CrossReferralReadable;
