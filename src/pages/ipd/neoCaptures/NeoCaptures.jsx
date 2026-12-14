import React, { useMemo, useState, useCallback } from "react";
import dayjs from "dayjs";
import {
  LoadingIndicator,
  TesseractThemeProvider,
  Card,
  DatePicker,
  Drawer,
  DrawerContent,
  DrawerBody,
} from "@dhspl-tatvacare/tesseract-ui";
import { TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import {
  FILTER_CHIPS,
  filterCaptures,
} from "./utils/neoConsultationUtils";
import { useTodayCaptures } from "./hooks/useTodayCaptures";
import { useInfiniteScroll } from "../inPatients/hooks/useInfiniteScroll";
import CaptureCard from "./components/CaptureCard";
import NeoCaptureDetail from "./NeoCaptureDetail";
import styles from "./NeoCaptures.module.scss";
import IpdActiveFilterBar from "../presentation/IpdActiveFilterBar";
import IpdEmptyState from "../presentation/IpdEmptyState";
import IpdPageHeader from "../presentation/IpdPageHeader";
import SearchInput from "../inPatients/components/SearchInput";

const DATE_FORMAT = "YYYY-MM-DD";

function isSameDay(a, b) {
  if (!a || !b) return false;
  const da = a instanceof Date ? a : new Date(a);
  const db = b instanceof Date ? b : new Date(b);
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  );
}

function startOfDay(date) {
  return dayjs(date).startOf("day");
}

/** Resolve DatePicker value (preset id | Date | {start,end}) → API start/end. */
function resolveApiDateRange(selectedDate) {
  const today = startOfDay(new Date());

  if (!selectedDate || selectedDate === "today") {
    const key = today.format(DATE_FORMAT);
    return { startDate: key, endDate: key };
  }

  if (typeof selectedDate === "string") {
    const presets = {
      yesterday: () => {
        const d = today.subtract(1, "day");
        return [d, d];
      },
      "last-7": () => [today.subtract(6, "day"), today],
      "last-30": () => [today.subtract(29, "day"), today],
      "this-month": () => [today.startOf("month"), today],
      "last-month": () => {
        const prev = today.subtract(1, "month");
        return [prev.startOf("month"), prev.endOf("month")];
      },
      "this-year": () => [today.startOf("year"), today],
      "last-year": () => {
        const prev = today.subtract(1, "year");
        return [prev.startOf("year"), prev.endOf("year")];
      },
    };
    const rangeFn = presets[selectedDate];
    if (rangeFn) {
      const [start, end] = rangeFn();
      return {
        startDate: start.format(DATE_FORMAT),
        endDate: end.format(DATE_FORMAT),
      };
    }
  }

  if (selectedDate instanceof Date) {
    const key = startOfDay(selectedDate).format(DATE_FORMAT);
    return { startDate: key, endDate: key };
  }

  if (selectedDate?.start) {
    const start = startOfDay(selectedDate.start);
    const end = startOfDay(selectedDate.end || selectedDate.start);
    return {
      startDate: start.format(DATE_FORMAT),
      endDate: (end.isBefore(start) ? start : end).format(DATE_FORMAT),
    };
  }

  const key = today.format(DATE_FORMAT);
  return { startDate: key, endDate: key };
}

function NeoCaptures() {
  const [activeFilter, setActiveFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState("today");

  const { startDate, endDate } = useMemo(
    () => resolveApiDateRange(selectedDate),
    [selectedDate]
  );
  const isSingleDay = startDate === endDate;
  const isTodayRange =
    isSingleDay && startDate === dayjs().format(DATE_FORMAT);

  const {
    captures,
    loading,
    loadingMore,
    error,
    hasMore,
    loadMore,
  } = useTodayCaptures({ startDate, endDate });

  const { lastElementRef } = useInfiniteScroll({
    hasMore,
    isLoading: loading || loadingMore,
    onLoadMore: loadMore,
  });

  const filteredCaptures = useMemo(
    () =>
      filterCaptures(captures, {
        activeFilter,
        contextFilter: "ipd",
        searchQuery,
      }),
    [captures, activeFilter, searchQuery]
  );

  const ipdCaptures = useMemo(
    () => captures.filter((c) => c.type === "IPD"),
    [captures]
  );

  const tagCounts = {
    all: ipdCaptures.length,
    needs_review: ipdCaptures.filter((c) => c.review).length,
    assigned: ipdCaptures.filter((c) => c.patientUniqueId > 0 && !c.review).length,
  };

  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [detailCapture, setDetailCapture] = useState(null);

  const handleOpen = useCallback((capture) => {
    setDetailCapture(capture);
    setDetailDrawerOpen(true);
  }, []);

  return (
    <TesseractThemeProvider>
      <div className={styles.page}>
        <IpdPageHeader title="Tatva Pendant" />

        <div className={styles.overlayWrap}>
          <Card variant="elevated" padding="none" radius="16">
            <div className={styles.cardInner}>
              <Tabs
                value={activeFilter}
                onValueChange={setActiveFilter}
                size="md"
                variant="line"
              >
                <div className={styles.tabsRow}>
                  <TabsList>
                    {FILTER_CHIPS.map((chip) => {
                      const iconName =
                        chip.key === "needs_review"
                          ? "danger"
                          : chip.key === "assigned"
                          ? "verify"
                          : "menu-board";
                      return (
                        <TabsTrigger
                          key={chip.key}
                          value={chip.key}
                          leftIcon={
                            <TPLibraryIcon
                              name={iconName}
                              variant={activeFilter === chip.key ? "bulk" : "linear"}
                              size={16}
                            />
                          }
                          tag={
                            loading
                              ? undefined
                              : String(tagCounts[chip.key] ?? 0)
                          }
                          tagTone="neutral"
                        >
                          {chip.label}
                        </TabsTrigger>
                      );
                    })}
                  </TabsList>
                </div>

                <div data-ipd-neo-toolbar="" className={styles.searchRow}>
                  <div className={styles.searchField}>
                    <SearchInput
                      placeholder="Search by name, bed, MRN..."
                      value={searchQuery}
                      onChange={setSearchQuery}
                      onClear={() => setSearchQuery("")}
                    />
                  </div>
                  <div className={styles.datePickerWrap}>
                    <DatePicker
                      size="sm"
                      mode="range"
                      months={2}
                      showPresets
                      value={selectedDate}
                      onChange={(val) => {
                        if (!val || val.type === "clear" || (!val.start && !val.presetId)) {
                          setSelectedDate("today");
                          return;
                        }
                        if (val.presetId) {
                          setSelectedDate(val.presetId);
                        } else if (val.start && val.end && isSameDay(val.start, val.end)) {
                          setSelectedDate(val.start);
                        } else if (val.start) {
                          setSelectedDate({ start: val.start, end: val.end });
                        }
                      }}
                    />
                  </div>
                </div>

                <div className={styles.appliedFilters}><IpdActiveFilterBar
                  items={[
                    ...(searchQuery.trim() ? [{ id: "search", label: "Search", value: searchQuery, onRemove: () => setSearchQuery("") }] : []),
                    ...(activeFilter !== "all" ? [{ id: "status", label: "Status", value: FILTER_CHIPS.find((chip) => chip.key === activeFilter)?.label || activeFilter, onRemove: () => setActiveFilter("all") }] : []),
                    ...(!isTodayRange ? [{ id: "date", label: "Date", value: isSingleDay ? dayjs(startDate).format("DD MMM YYYY") : `${dayjs(startDate).format("DD MMM YYYY")} to ${dayjs(endDate).format("DD MMM YYYY")}`, onRemove: () => setSelectedDate("today") }] : []),
                  ]}
                  onClearAll={() => { setSearchQuery(""); setActiveFilter("all"); setSelectedDate("today"); }}
                /></div>

                {FILTER_CHIPS.map((chip) => (
                  <TabsContent key={chip.key} value={chip.key}>
                    <div className={styles.list}>
                      {loading && (
                        <div className={styles.loadingWrap}>
                          <LoadingIndicator
                            size="md"
                            label="Loading captures..."
                          />
                        </div>
                      )}

                      {!loading && error && (
                        <IpdEmptyState icon="clipboard-close" title="Failed to load">
                          Unable to load consultations. Please try again.
                        </IpdEmptyState>
                      )}

                      {!loading &&
                        !error &&
                        filteredCaptures.map((capture, index) => {
                          const isLast = index === filteredCaptures.length - 1;
                          return (
                            <div
                              key={capture.id}
                              ref={isLast ? lastElementRef : undefined}
                            >
                              <CaptureCard
                                capture={capture}
                                onOpen={handleOpen}
                              />
                            </div>
                          );
                        })}

                      {loadingMore && (
                        <div className={styles.loadingWrap}>
                          <LoadingIndicator
                            size="sm"
                            label="Loading more..."
                          />
                        </div>
                      )}

                      {!loading && !error && filteredCaptures.length === 0 && (
                        <IpdEmptyState icon="box-search" title={isTodayRange ? "No captures today" : "No captures found"}>
                          {isTodayRange
                            ? "Voice captures from your Tatva Pendant will appear here."
                            : isSingleDay
                              ? "No voice captures were recorded on the selected date. Try a different date."
                              : "No voice captures were recorded in the selected date range. Try different dates."}
                        </IpdEmptyState>
                      )}
                    </div>
                  </TabsContent>
                ))}
              </Tabs>
            </div>
          </Card>
        </div>
      </div>

      {/* Detail drawer */}
      <Drawer open={detailDrawerOpen} onOpenChange={setDetailDrawerOpen}>
        <DrawerContent
          width="90%"
          title={detailCapture?.title || "Capture Details"}
        >
          <DrawerBody>
            {detailCapture && (
              <NeoCaptureDetail
                captureId={detailCapture.id}
                inDrawer
              />
            )}
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </TesseractThemeProvider>
  );
}

export default NeoCaptures;
