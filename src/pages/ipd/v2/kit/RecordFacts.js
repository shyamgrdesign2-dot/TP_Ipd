/**
 * RecordFactsContext: "strip" when the record body sits under a Filled by strip that already shows
 * the record time (Created at), so the body does not repeat a date / time row (owner,
 * 07-Dec-2026: one strip, one time). Without a provider the body shows its own date / time tags.
 */
import { createContext } from "react";

export const RecordFactsContext = createContext(null);
