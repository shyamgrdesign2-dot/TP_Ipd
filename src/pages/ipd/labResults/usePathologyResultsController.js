/* eslint-disable react-hooks/exhaustive-deps */
/**
 * usePathologyResultsController: behaviour of the Pathology Results tab of the Lab Results page,
 * shared by the legacy view (PathologyResults.jsx) and the v2 view
 * (v2/aux/PathologyResultsV2.jsx).
 * Moved VERBATIM from PathologyResults.jsx lines 55-352 and 366-426 (git HEAD 69d3d75dc):
 * redux selectors, getPathologyResults / loadAddedSelections reads, error toasts, header/row
 * scroll sync, debounced search, date range handling, selection handlers, value trend, and
 * Add to Discharge Summary (with its toast). getValueTrendIcon and renderCategoryHeader are JSX
 * and stay in the views.
 * Kept behaviour fix (working tree, kept on purpose): handleSearchClear cancels the pending
 * debounced search first, so a clear is never overwritten by a late debounced dispatch.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { message } from "antd";
import { useDispatch } from "react-redux";
import { useState, useCallback, useRef, useEffect } from "react";
import { useSelector } from "react-redux";
import {
  selectFilteredPathologyResults,
  selectScanError,
  selectSelectedTests,
  selectSelectedCategories,
  selectError,
  selectUpdateError,
  selectSearchText,
  selectExpandedCategories,
  selectTotalSelectionCount,
  selectTotalItemCount,
  selectIsAllSelected,
  selectIsMainCheckboxIndeterminate,
  getPathologyResults,
  toggleCategory,
  selectAll,
  deselectAll,
  selectCategoryWithTests,
  deselectCategoryWithTests,
  selectTest,
  deselectTest,
  selectCategory,
  deselectCategory,
  clearError,
  addToDischargeSummary,
  setSearchText,
  setSelectedDateRange,
  selectFilteredAvailableDates,
  selectIsLoading,
  selectSelectedDateRange,
  loadAddedSelections,
} from "../../../redux/ipd/labResultsSlice";
import { useLocation } from "react-router-dom";
import moment from "moment";
import { MESSAGE_KEY } from "../../../utils/constants";
import visitEnd from "../../../assets/images/end-visit.svg";
import imgCloseVisit from "../../../assets/images/close-visit.svg";
import { debounce } from "lodash";

export default function usePathologyResultsController() {
  const { state } = useLocation();
  const { patientDetails } = state || {};

  const patientId = patientDetails?.details?.id;
  const { admissionId, mrno } = patientDetails;
  const dispatch = useDispatch();
  const [isScrolled, setIsScrolled] = useState(false);

  // Debounced search function
  const debouncedSearch = useCallback(
    debounce((searchValue) => {
      dispatch(setSearchText(searchValue));
    }, 300),
    [dispatch]
  );

  // Redux state
  const pathologyResults = useSelector(selectFilteredPathologyResults);
  const scanError = useSelector(selectScanError);
  const selectedTests = useSelector(selectSelectedTests);
  const selectedCategories = useSelector(selectSelectedCategories);
  const searchText = useSelector(selectSearchText);
  const expandedCategories = useSelector(selectExpandedCategories);
  const error = useSelector(selectError);
  const updateError = useSelector(selectUpdateError);
  const totalSelectionCount = useSelector(selectTotalSelectionCount);
  const totalItemCount = useSelector(selectTotalItemCount);
  const isAllSelected = useSelector(selectIsAllSelected);
  const isMainIndeterminate = useSelector(selectIsMainCheckboxIndeterminate);
  const availableDates = useSelector(selectFilteredAvailableDates);
  const isLoading = useSelector(selectIsLoading);
  const selectedDateRange = useSelector(selectSelectedDateRange);
  // Local state for date filtering UI
  const [dateStatus, setDateStatus] = useState("closed");
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

  // Local state for search input (for immediate UI updates)
  const [localSearchText, setLocalSearchText] = useState("");

  // Refs for scroll synchronization
  const headerScrollRef = useRef(null);
  const rowScrollRefs = useRef({});

  const pathologyResultsNoOfDays = 6000;

  // Sync local search text with Redux state
  useEffect(() => {
    setLocalSearchText(searchText);
  }, [searchText]);

  useEffect(() => {
    if (patientId && admissionId) {
      dispatch(
        getPathologyResults({
          mrno,
          noOfDays: pathologyResultsNoOfDays,
          patientId,
          admissionId,
          filterStartDate: selectedDateRange?.startDate,
          filterEndDate: selectedDateRange?.endDate,
          search: searchText,
        })
      );
    }
  }, [dispatch, patientId, admissionId, mrno]);

  // After results load, fetch what was added earlier and mark selections
  useEffect(() => {
    if (
      patientId &&
      admissionId &&
      pathologyResults.length > 0 // ensure we have keys to map into
    ) {
      dispatch(loadAddedSelections({ patientId, admissionId }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, patientId, admissionId, pathologyResults.length]);

  // Handle errors
  useEffect(() => {
    if (error) {
      message.error(`Error loading lab results: ${error}`);
      dispatch(clearError());
    }
    if (updateError) {
      message.error(`Error updating lab results: ${updateError}`);
      dispatch(clearError());
    }
    if (scanError) {
      message.error(`Error loading scan results: ${scanError}`);
      dispatch(clearError());
    }
  }, [error, updateError, scanError, dispatch]);

  // Synchronize scrolling between header and rows
  useEffect(() => {
    const handleScroll = (e) => {
      const scrollLeft = e.target.scrollLeft;
      setIsScrolled(scrollLeft > 0);

      // Update header if source wasn't header
      if (
        headerScrollRef.current &&
        e.target !== headerScrollRef.current &&
        headerScrollRef.current.scrollLeft !== scrollLeft
      ) {
        headerScrollRef.current.scrollLeft = scrollLeft;
      }

      // Update all rows immediately
      Object.values(rowScrollRefs.current).forEach((ref) => {
        if (ref && ref !== e.target && ref.scrollLeft !== scrollLeft) {
          ref.scrollLeft = scrollLeft;
        }
      });
    };

    // Add event listeners
    if (headerScrollRef.current) {
      headerScrollRef.current.addEventListener("scroll", handleScroll);
    }

    Object.values(rowScrollRefs.current).forEach((ref) => {
      if (ref) {
        ref.addEventListener("scroll", handleScroll);
      }
    });

    // Cleanup
    return () => {
      if (headerScrollRef.current) {
        headerScrollRef.current.removeEventListener("scroll", handleScroll);
      }
      Object.values(rowScrollRefs.current).forEach((ref) => {
        if (ref) {
          ref.removeEventListener("scroll", handleScroll);
        }
      });
    };
  }, [expandedCategories, pathologyResults]); // Re-run when categories expand/collapse

  // Sync new rows to current scroll position when categories expand
  useEffect(() => {
    if (headerScrollRef.current) {
      const currentScrollLeft = headerScrollRef.current.scrollLeft;

      // Sync all row refs to the header's current scroll position
      Object.values(rowScrollRefs.current).forEach((ref) => {
        if (ref && ref.scrollLeft !== currentScrollLeft) {
          ref.scrollLeft = currentScrollLeft;
        }
      });
    }
  }, [expandedCategories, pathologyResults]); // Re-run when categories expand/collapse

  const getCategoryTestKeys = (categoryKey) => {
    const category = pathologyResults.find((cat) => cat.key === categoryKey);
    return category ? category.tests.map((test) => test.key) : [];
  };

  // Handle search input change with debouncing
  const handleSearchChange = (value) => {
    setLocalSearchText(value);
    debouncedSearch(value);
  };

  // Handle search clear
  const handleSearchClear = () => {
    debouncedSearch.cancel();
    setLocalSearchText("");
    dispatch(setSearchText(""));
  };

  const onDatePickerToggle = () => {
    setIsDatePickerOpen(!isDatePickerOpen);
  };

  const onDateCancel = () => {
    setDateStatus(null);
    setIsDatePickerOpen(!isDatePickerOpen);
    dispatch(setSelectedDateRange(null));
  };

  const onDateRangeChange = useCallback(
    (dates, dateStrings) => {
      if (dates) {
        // Determine date status based on selected dates
        const today = moment().format("YYYY-MM-DD");
        const startDate = moment(dateStrings[0], "DD-MM-YYYY").format(
          "YYYY-MM-DD"
        );
        const endDate = moment(dateStrings[1], "DD-MM-YYYY").format(
          "YYYY-MM-DD"
        );

        if (startDate === today && endDate === today) {
          setDateStatus(1);
        } else if (
          startDate === moment().add(-1, "d").format("YYYY-MM-DD") &&
          endDate === today
        ) {
          setDateStatus(2);
        } else if (
          startDate === moment().add(-7, "d").format("YYYY-MM-DD") &&
          endDate === today
        ) {
          setDateStatus(3);
        } else if (
          startDate === moment().add(-1, "M").format("YYYY-MM-DD") &&
          endDate === today
        ) {
          setDateStatus(4);
        } else {
          setDateStatus(null);
        }

        // Dispatch to Redux instead of local state
        dispatch(setSelectedDateRange([startDate, endDate]));
      } else {
        setDateStatus(null);
        dispatch(setSelectedDateRange(null));
      }
    },
    [dispatch]
  );

  // Handle main checkbox (select all)
  const handleMainCheckboxChange = (checked) => {
    if (checked) {
      dispatch(selectAll());
    } else {
      dispatch(deselectAll());
    }
  };

  // Handle category checkbox
  const handleCategoryCheckboxChange = (categoryKey, checked) => {
    const categoryTestKeys = getCategoryTestKeys(categoryKey);

    if (checked) {
      dispatch(
        selectCategoryWithTests({ categoryKey, testKeys: categoryTestKeys })
      );
    } else {
      dispatch(
        deselectCategoryWithTests({ categoryKey, testKeys: categoryTestKeys })
      );
    }
  };

  // Handle individual test checkbox
  const handleTestCheckboxChange = (testKey, categoryKey, checked) => {
    if (checked) {
      dispatch(selectTest(testKey));

      // Check if all tests in category are now selected
      const categoryTestKeys = getCategoryTestKeys(categoryKey);
      const updatedSelectedTests = [...selectedTests, testKey];
      const allCategoryTestsSelected = categoryTestKeys.every((key) =>
        updatedSelectedTests.includes(key)
      );

      if (
        allCategoryTestsSelected &&
        !selectedCategories.includes(categoryKey)
      ) {
        dispatch(selectCategory(categoryKey));
      }
    } else {
      dispatch(deselectTest(testKey));

      // Deselect category if it was selected
      if (selectedCategories.includes(categoryKey)) {
        dispatch(deselectCategory(categoryKey));
      }
    }
  };

  // Helper function to determine trend based on value and reference range
  const getValueTrend = (value, refRange) => {
    if (!value || !refRange || value === "--") {
      return null;
    }

    // Extract numeric value from string (remove units)
    const numericValue = parseFloat(value.toString().replace(/[^\d.-]/g, ""));
    if (isNaN(numericValue)) {
      return null;
    }

    if (numericValue > refRange.max) {
      return "above";
    } else if (numericValue < refRange.min) {
      return "below";
    }

    return "normal";
  };

  const handleCategoryToggle = (categoryKey) => {
    dispatch(toggleCategory(categoryKey));
  };

  // Handle add to discharge summary
  const handleAddToDischarge = async () => {
    try {
      const result = await dispatch(
        addToDischargeSummary({
          patientId,
          admissionId,
        })
      );

      if (result.meta.requestStatus === "fulfilled") {
        message.open({
          key: MESSAGE_KEY,
          type: "",
          className: "message-appointment",
          content: (
            <div className="d-flex align-items-center">
              <img src={visitEnd} className="me-3" alt="end" />
              <div>
                <div className="title-common text-start fontroboto">
                  Selected Lab Results Added to Discharge Summary
                </div>
              </div>
              <img
                src={imgCloseVisit}
                className="ms-3"
                onClick={() => message.destroy()}
                alt="Close"
              />
            </div>
          ),
          duration: 3,
        });
      } else {
        console.error("Failed to add items to discharge summary");
      }
    } catch (error) {
      message.error("Failed to add items to discharge summary");
    }
  };

  // Helper function to check if category is selected
  const isCategorySelected = (categoryKey) => {
    return selectedCategories.includes(categoryKey);
  };

  // Helper function to check if category is indeterminate
  const isCategoryIndeterminate = (categoryKey) => {
    const categoryTestKeys = getCategoryTestKeys(categoryKey);
    const selectedCategoryTests = categoryTestKeys.filter((key) =>
      selectedTests.includes(key)
    );
    return (
      selectedCategoryTests.length > 0 &&
      selectedCategoryTests.length < categoryTestKeys.length
    );
  };

  return {
    patientDetails,
    patientId,
    admissionId,
    mrno,
    dispatch,
    isScrolled,
    setIsScrolled,
    debouncedSearch,
    pathologyResults,
    scanError,
    selectedTests,
    selectedCategories,
    searchText,
    expandedCategories,
    error,
    updateError,
    totalSelectionCount,
    totalItemCount,
    isAllSelected,
    isMainIndeterminate,
    availableDates,
    isLoading,
    selectedDateRange,
    dateStatus,
    setDateStatus,
    isDatePickerOpen,
    setIsDatePickerOpen,
    localSearchText,
    setLocalSearchText,
    headerScrollRef,
    rowScrollRefs,
    pathologyResultsNoOfDays,
    getCategoryTestKeys,
    handleSearchChange,
    handleSearchClear,
    onDatePickerToggle,
    onDateCancel,
    onDateRangeChange,
    handleMainCheckboxChange,
    handleCategoryCheckboxChange,
    handleTestCheckboxChange,
    getValueTrend,
    handleCategoryToggle,
    handleAddToDischarge,
    isCategorySelected,
    isCategoryIndeterminate,
  };
}
