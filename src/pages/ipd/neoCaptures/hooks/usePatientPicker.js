import { useCallback, useEffect, useRef, useState } from 'react';
import ApiAppointments from '../../../../api/services/ApiAppointments';
import IpdService from '../../../../api/services/IpdService';
import { fetchAllPatients } from '../../../allPatients.js/service';
import {
  buildIpdDoctorIdsFilter,
  normalizeIpdPickerPatients,
  normalizePickerPatients,
} from '../utils/patientPickerUtils';

const PAGE_LIMIT = 25;
const IPD_PAGE_LIMIT = 50;

const IPD_PATIENT_QUERY = {
  page: 1,
  limit: IPD_PAGE_LIMIT,
  ward: '',
  patientId: '',
  startDate: '',
  endDate: '',
  sort: 'admittedOn:desc',
  isDischarged: false,
  sentForApproval: false,
  isIntimateDischarged: false,
};

async function fetchIpdPatients(searchValue, doctorIdsFilter) {
  const response = await IpdService.getPatients({
    ...IPD_PATIENT_QUERY,
    search: searchValue,
    doctorIdsFilter,
  });
  return normalizeIpdPickerPatients(response);
}

export function usePatientPicker({ enabled = true, initialQuery = '', mode = 'opd' } = {}) {
  const [query, setQuery] = useState(initialQuery);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const debounceRef = useRef(null);

  const loadPatients = useCallback(async (searchValue = '') => {
    setLoading(true);
    setLoadError(null);
    try {
      if (mode === 'ipd') {
        const doctorIdsFilter = buildIpdDoctorIdsFilter();
        let list = await fetchIpdPatients(searchValue, doctorIdsFilter);

        if (!list.length && doctorIdsFilter) {
          list = await fetchIpdPatients(searchValue, '');
        }

        setPatients(list);
        if (!list.length && !searchValue) {
          setLoadError('No in-patients found for your hospital. Log in with an IPD-enabled account.');
        }
        return;
      }

      const response = await fetchAllPatients({
        page: 1,
        limit: PAGE_LIMIT,
        search: searchValue,
      });
      let list = normalizePickerPatients(response);

      if (!list.length && searchValue) {
        const fallback = await ApiAppointments.searchPatients(searchValue, '');
        list = normalizePickerPatients(fallback);
      } else if (!list.length && !searchValue) {
        const fallback = await ApiAppointments.searchPatients('', '');
        list = normalizePickerPatients(fallback);
      }

      setPatients(list);
    } catch {
      setPatients([]);
      setLoadError(
        mode === 'ipd'
          ? 'Could not load in-patients. Check IPD access for your account.'
          : 'Could not load patients.'
      );
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    if (!enabled) return undefined;

    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      loadPatients(query.trim());
    }, query.trim() ? 350 : 0);

    return () => clearTimeout(debounceRef.current);
  }, [enabled, query, loadPatients]);

  useEffect(() => () => clearTimeout(debounceRef.current), []);

  return {
    query,
    setQuery,
    patients,
    loading,
    loadError,
  };
}
