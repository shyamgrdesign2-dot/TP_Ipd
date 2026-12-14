import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import usePatientContext from "../stores/patientContext";
import PendantTranscriptView from "./PendantTranscriptView";
import PendantNotesView from "./PendantNotesView";
import {
  getIpdTabSections,
  IPD_CAPTURE_TABS,
} from "../../neoCaptures/utils/ipdDigitizedUtils";

const MENU_ID_TO_TAB_KEY = {
  assessment: "assessments",
  progress: "progress",
  consultantNotes: "consultant",
  otNotes: "ot",
  crossReferral: "cross_referral",
  dischargeSummary: "discharge",
};

const PendantCanvasView = ({
  conversation,
  digitizedOutput,
  consultation,
}) => {
  const activeFormId = usePatientContext((s) => s.activeFormId);
  const preferredTabKey = MENU_ID_TO_TAB_KEY[activeFormId] || null;
  const tabsWrapRef = useRef(null);
  const userPickedConversationRef = useRef(false);

  // On a form page, only show that module's pendant notes (not Assessments while on Progress, etc.)
  const visibleNoteTabs = useMemo(() => {
    if (!digitizedOutput) return [];

    const tabsWithData = IPD_CAPTURE_TABS.filter(
      (tab) => getIpdTabSections(digitizedOutput, tab.key).length > 0
    );

    if (!preferredTabKey) return tabsWithData;

    const preferredDef = IPD_CAPTURE_TABS.find((t) => t.key === preferredTabKey);
    if (!preferredDef) return tabsWithData;

    const preferredWithData = tabsWithData.find((t) => t.key === preferredTabKey);
    return preferredWithData ? [preferredWithData] : [preferredDef];
  }, [digitizedOutput, preferredTabKey]);

  // Always prefer the open form module (Assessment / Progress / …). Never default to Conversation.
  const resolvedTab = useMemo(() => {
    if (preferredTabKey) return preferredTabKey;
    if (visibleNoteTabs.length > 0) return visibleNoteTabs[0].key;
    return "conversation";
  }, [preferredTabKey, visibleNoteTabs]);

  const [activeTab, setActiveTab] = useState(resolvedTab);
  const prevPreferredRef = useRef(undefined);

  useEffect(() => {
    if (prevPreferredRef.current !== preferredTabKey) {
      prevPreferredRef.current = preferredTabKey;
      userPickedConversationRef.current = false;
      setActiveTab(resolvedTab);
      return;
    }
    if (!userPickedConversationRef.current) {
      setActiveTab(resolvedTab);
    }
  }, [preferredTabKey, resolvedTab]);

  const handleTabChange = useCallback((next) => {
    userPickedConversationRef.current = next === "conversation";
    setActiveTab(next);
  }, []);

  // Module tab first (auto-selected), Conversation last — never Conversation-first
  const segmentOptions = useMemo(() => {
    const opts = visibleNoteTabs.map((tab) => ({
      value: tab.key,
      label: tab.label,
    }));
    opts.push({ value: "conversation", label: "Conversation" });
    return opts;
  }, [visibleNoteTabs]);

  useEffect(() => {
    if (!tabsWrapRef.current) return;
    const activeBtn = tabsWrapRef.current.querySelector("[data-pendant-tab-active='true']");
    if (!activeBtn) return;
    activeBtn.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
  }, [activeTab]);

  return (
    <div className="da-pendant-canvas">
      <div className="da-pendant-tabs-wrap" ref={tabsWrapRef}>
        <div className="da-pendant-seg" role="radiogroup" aria-label="Pendant notes tabs">
          {segmentOptions.map((opt) => {
            const selected = activeTab === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={selected}
                data-pendant-tab-active={selected ? "true" : "false"}
                className={`da-pendant-seg-btn${selected ? " da-pendant-seg-btn--active" : ""}`}
                onClick={() => handleTabChange(opt.value)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="da-pendant-tab-content">
        {activeTab === "conversation" ? (
          <PendantTranscriptView conversation={conversation} />
        ) : (
          <PendantNotesView
            tabKey={activeTab}
            digitizedOutput={digitizedOutput}
            consultation={consultation}
          />
        )}
      </div>
    </div>
  );
};

export default React.memo(PendantCanvasView);
