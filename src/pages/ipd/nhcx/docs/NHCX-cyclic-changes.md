# NHCX cyclic package changes

- **3-hour minimum removed.** A cycle can have any start and end time. The end must still be after the start, and both must be on the same day.
- **One cycle per day.** A date that already has a cycle is disabled in the date picker. Saving a second cycle on the same date shows "Only one cycle per day". Before, it replaced the old cycle. The next day can be used right after midnight (for example 23:58 on the 26th, then 00:03 on the 27th).
- **No limit against the pre-auth amount on Final bill.** The "Final bill is above the approved amount" warning is removed. The payer can approve more. The first value shown is still the pre-auth amount.
- **Stale biometric no longer shown as today's.** The "Today's biometric recorded" banner now needs a scan from the same calendar day (IST), using `verified_at`. An older scan is ignored, the banner is hidden, Save cycle stays disabled, and a new Face, Fingerprint or Iris scan is asked for.
- **Refresh cycles clears the cached biometric.** If the backend returns no biometric, the one cached in the browser from an earlier day is cleared.
- **Tests updated.** Cyclic tests now cover the removed 3-hour rule, one cycle per day, and the same-day biometric check.

## Files changed

- `integration/nhcxCyclic.js`
- `integration/NhcxCyclicSessions.jsx`
- `NhcxCashlessWizard.jsx`
- `__tests__/nhcxCyclic.test.js`
