/**
 * View glue for the v2 Stylus editor: converts kit control values to the legacy shapes the
 * shared controller's handlers expect (exactly what the legacy antd controls handed them), so
 * the controller and its payloads stay untouched.
 *   DateField  -> Date          legacy DatePicker -> dayjs (only the date part is used)
 *   TimeField  -> "HH:mm"       legacy TimePicker -> dayjs (only hour / minute are used)
 *   Dropdown   -> value(s)      legacy Select     -> (value(s), option(s) with `key`)
 */
import dayjs from "dayjs";

export const toDayjsDate = (date) => (date ? dayjs(date) : null);

/** "HH:mm" on top of `base` (or today), seconds cleared; null stays null. */
export const toDayjsTime = (hhmm, base) => {
  if (!hhmm) return null;
  const [h, m] = String(hhmm).split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return dayjs(base && dayjs(base).isValid() ? base : undefined)
    .hour(h)
    .minute(m)
    .second(0);
};

export const toHHmm = (value) => (value && dayjs(value).isValid() ? dayjs(value).format("HH:mm") : null);

/** The antd `option` argument for a Dropdown value: the matching option object(s), by value. */
export const optionArgFor = (value, options = []) => {
  const find = (v) => options.find((o) => o.value === v) || { value: v, label: v };
  if (Array.isArray(value)) return value.map(find);
  if (value === undefined || value === null || value === "") return undefined;
  return find(value);
};

/** Dropdown single-select "Clear" hands back ""; the antd Select handed back undefined. */
export const fromDropdownValue = (value) => (value === "" ? undefined : value);

/** Strip duplicate option values (Dropdown keys rows by value). First one wins, as antd showed. */
export const uniqueOptions = (options = []) => {
  const seen = new Set();
  return options.filter((o) => {
    if (seen.has(o.value)) return false;
    seen.add(o.value);
    return true;
  });
};
