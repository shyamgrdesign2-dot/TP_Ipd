/**
 * useSurgeryTeamController: behaviour of the OT Notes "Surgery Team" section, shared by the legacy
 * view (SurgeryTeam.jsx) and the v2 view (v2/ot/editor/sections/SurgeryTeamSectionV2.jsx).
 * Moved VERBATIM from SurgeryTeam.jsx lines 18-35 (git HEAD 69d3d75dc): redux reads, doctor list,
 * GenX primary surgeon flag, doctor / GenX surgeon fetch effect. The JSX inline bodies moved here
 * unchanged as named handlers:
 *   handleGenxPrimarySurgeonChange(role, value, option)   lines 67-87
 *   handleAnaesthesiologistChange(role, e)                lines 145-146
 *   handleTeamSearch(q)                                   lines 181-182
 *   handleTeamRoleChange(role, values, options)           lines 185-222
 * Option lists live in otNotesHelpers.js (buildTeamRoleOptions, buildGenxSurgeonOptions).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  setSurgeryTeam,
  getGenxSurgeonOptions,
} from "../../../redux/ipd/otNotesSlice";
import { fetchFilters } from "../../../redux/ipd/inPatientsSlice";
import { isGenxIntegratedIpdHospital } from "../../../utils/utils";

export default function useSurgeryTeamController(props) {
  const { isEditable = true, sectionData } = props || {};
  const { surgeryTeam, genxSurgeonOptions } = useSelector(
    (state) => state.otNotes
  );
  const { filters } = useSelector((state) => state.inPatients);
  const doctorsList = filters?.doctor || [];
  const initialValue = useMemo(() => surgeryTeam || {}, [surgeryTeam]);
  const dispatch = useDispatch();
  // Zydus/MAHE — Primary Surgeon comes from the GenX employee master (single select); the
  // selected employeeId feeds the OT request's primarySurgeonEmpNo.
  const isGenxPrimarySurgeonSelect = isGenxIntegratedIpdHospital();

  useEffect(() => {
    dispatch(fetchFilters({ field: "doctor" }));
    if (isGenxPrimarySurgeonSelect) {
      dispatch(getGenxSurgeonOptions());
    }
  }, []);

  const handleGenxPrimarySurgeonChange = (role, value, option) => {
    if (value === undefined || value === null) {
      dispatch(setSurgeryTeam({ roleId: role.id, value: [] }));
      return;
    }
    const entry = option?.entry;
    dispatch(
      setSurgeryTeam({
        roleId: role.id,
        value: entry
          ? [
              {
                employeeId: String(entry.employeeId),
                empNo: entry.empNo,
                name: entry.name,
              },
            ]
          : [],
      })
    );
  };

  const handleAnaesthesiologistChange = (role, e) =>
    dispatch(setSurgeryTeam({ roleId: role.id, value: e }));

  const handleTeamSearch = (q) =>
    dispatch(fetchFilters({ field: "doctor", search: q }));

  const handleTeamRoleChange = (role, values, options) => {
    if (!values || values.length === 0) {
      dispatch(setSurgeryTeam({ roleId: role.id, value: [] }));
      return;
    }

    const parsedValues = [];

    if (Array.isArray(options)) {
      // Handle multiple selections
      options.forEach((option, index) => {
        try {
          const parsed = option?.key ? JSON.parse(option.key) : null;
          if (parsed) {
            parsedValues.push(parsed);
          } else {
            parsedValues.push({ name: values[index] });
          }
        } catch (e) {
          parsedValues.push({ name: values[index] });
        }
      });
    } else {
      // Handle single selection (fallback)
      try {
        const parsed = options?.key ? JSON.parse(options.key) : null;
        if (parsed) {
          parsedValues.push(parsed);
        } else {
          parsedValues.push({ name: values });
        }
      } catch (e) {
        parsedValues.push({ name: values });
      }
    }

    dispatch(setSurgeryTeam({ roleId: role.id, value: parsedValues }));
  };

  return {
    isEditable,
    sectionData,
    surgeryTeam,
    genxSurgeonOptions,
    filters,
    doctorsList,
    initialValue,
    dispatch,
    isGenxPrimarySurgeonSelect,
    handleGenxPrimarySurgeonChange,
    handleAnaesthesiologistChange,
    handleTeamSearch,
    handleTeamRoleChange,
  };
}
