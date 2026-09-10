import { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";

import { doctorDepartmentRoles } from "../../../redux/ipd/ipdSlice";
import { isReceptionistDashboard } from "../../../utils/receptionistDashboard";

/**
 * The doctor ids the billing endpoints are queried with.
 *
 * The billing dashboard rejects a request that names no doctor, so getting this
 * list right is what makes the tables load at all.
 *
 * Three sources, in order:
 *
 * 1. Kea's entry URL (`um_id` / `um_name`). Its OPD billing iframe names the
 *    doctors there; its IPD iframe does not, and IPD navigates with NavLink,
 *    which drops the query string after the first click.
 * 2. The IPD department-roles lookup, for a receptionist. `/api/v1/doctor`
 *    answers 404 for a receptionist token, so it cannot be the fallback here;
 *    department-roles is the one list a receptionist is allowed to read.
 * 3. The doctor's own list, unchanged — `doctorList` when it has arrived,
 *    otherwise their own `userId`.
 *
 * A receptionist must never fall back to `[userId]`: their own um_id owns no
 * bills, so every query would come back empty rather than erroring, which is
 * the failure that hides bills instead of reporting a problem.
 */
export const useBillingDoctorIds = () => {
  const dispatch = useDispatch();
  const { doctorList } = useSelector((state) => state.bulkMessages);
  const { userId } = useSelector((state) => state.doctors);
  const { doctorDepartmentRoles: deptRoles, doctorDepartmentRolesSettled } =
    useSelector((state) => state.ipd);

  // Latched rather than read off the URL, for the NavLink reason above. Only
  // the doctor-id source keys off this; the receptionist branches elsewhere are
  // left on their existing URL check so their companion params stay in step.
  const isReceptionistIframe = isReceptionistDashboard();

  const keaDoctors = useMemo(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const ids = params.get("um_id")?.split(",") ?? [];
      const names = params.get("um_name")?.split(",") ?? [];
      return ids
        .map((id, index) => ({
          um_id: parseInt(id, 10),
          um_name: names[index],
        }))
        .filter((doctor) => Number.isInteger(doctor.um_id));
    } catch (e) {
      return [];
    }
  }, []);

  const needsDeptRoles = isReceptionistIframe && keaDoctors.length === 0;

  useEffect(() => {
    if (needsDeptRoles && !doctorDepartmentRolesSettled) {
      dispatch(doctorDepartmentRoles());
    }
  }, [needsDeptRoles, doctorDepartmentRolesSettled, dispatch]);

  const deptRoleDoctors = useMemo(() => {
    if (!needsDeptRoles) return [];
    const departments = Array.isArray(deptRoles)
      ? deptRoles
      : deptRoles?.data ?? [];
    const byId = new Map();
    departments.forEach((department) =>
      (department?.doctors ?? []).forEach((doctor) => {
        if (doctor?.doctorId != null && !byId.has(doctor.doctorId)) {
          byId.set(doctor.doctorId, {
            um_id: doctor.doctorId,
            um_name: doctor.doctorName,
          });
        }
      })
    );
    return [...byId.values()];
  }, [needsDeptRoles, deptRoles]);

  return useMemo(() => {
    if (keaDoctors.length > 0) {
      return {
        doctorList: keaDoctors,
        doctorIds: keaDoctors.map((doctor) => doctor.um_id),
        settled: true,
      };
    }

    if (isReceptionistIframe) {
      return {
        doctorList: deptRoleDoctors,
        doctorIds: deptRoleDoctors.map((doctor) => doctor.um_id),
        settled: doctorDepartmentRolesSettled,
      };
    }

    const apiDoctorIds = doctorList.map((doctor) => doctor.um_id);
    return {
      doctorList,
      doctorIds: apiDoctorIds.length > 0 ? apiDoctorIds : [userId],
      settled: true,
    };
  }, [
    keaDoctors,
    isReceptionistIframe,
    deptRoleDoctors,
    doctorDepartmentRolesSettled,
    doctorList,
    userId,
  ]);
};
