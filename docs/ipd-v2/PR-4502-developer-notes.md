# IPD v2: notes for PR #4502

PR: https://github.com/DHSPL-Tatvacare/Pm-Doctor-Portal/pull/4502
Branch `feat/ipd-v2-only-dev` into `ipd-dev`. It merges cleanly with the latest `ipd-dev`.
Frontend only. No backend, API or payload changes.

## What changed

1. **v2 is the only IPD UI.** The `ipd-tesseract-ui` flag and the old views are removed. These routes now render v2 directly:
   - Admission Assessment
   - Progress Notes
   - Consultant Notes
   - OT Notes
   - Cross Referral and Cross Referral Response
   - Discharge Summary
   - Stylus editor and review

   The patient workspace tabs also render v2. Only OPD, Billing and Certificate still use the existing screens.
2. **Time field bug fixed.** Any click on a form used to set the time to 09:00 AM, and that wrong time was saved. The design-system date picker 1.0.6 was causing it. Time now changes only when the user opens the picker and picks one.
3. **Stylus Back button fixed.** The "leave page" dialog was hidden behind the canvas, so Back looked dead.
4. **Preview polish:**
   - Read-only text (such as Presenting Complaints) no longer has an input box border.
   - Empty-state text fits on one or two lines.
   - Progress, Consultant, OT and Cross Referral show a timeline. Older days start folded and open with the chevron.
5. **Tests:** the save-payload tests now compare v2 against payloads recorded from the old forms. They are in `src/pages/ipd/v2/__testSupport__/fixtures/`.

## Checks done

- Full Jest suite compared with `ipd-dev`: no new failures.
  - `App.test.js` and `nhcxClaimDates.test.js` fail on `ipd-dev` too, so they are not from this PR.
- Production build (`REACT_APP_ENV=ipd`) passes.
- Smoke-tested on UAT data:
  - All 12 patient tabs and all forms open.
  - Stylus canvas: Back returns to the workspace.
  - Discharge print preview opens.
  - Admission Assessment saved end to end on the dummy patient "Qa Dummy Ipdv Two" (PAT0925).

## After merge to UAT

- Hard refresh once. Old cached bundles can still show the old UI.
- Quick check:
  - Open a patient.
  - Save one Progress note and check its time stays as entered.
  - Open a Stylus note and press Back.

## Known, not from this PR

- A new Progress note's period defaults to "Morning" whatever the time. The old screen did the same.
- The forms log a `[useIpdVoiceSidebarDisplay]` error in the browser console. It also happens on `ipd-dev`.
