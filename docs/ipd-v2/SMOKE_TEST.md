# IPD Patient Workspace v2: smoke-test checklist

Branch `codex/ui-enhancement`, nothing committed. Run `npm run start:dev` (launch config `ipd`, port 3000),
open `http://localhost:3000/ipd/inPatients?ipdMock=1&ipdUi=v2` (add `&authToken=...` on first load if
logged out). Check each item on **Demo Typed Patient** and **Demo Stylus Patient**, at desktop
(1366x900) and iPad landscape (1024x768). Drop `ipdUi=v2` to compare with the legacy UI, which is the
UAT behaviour.

## Behaviour (must match legacy / UAT)

- [ ] Every tab opens: Admission Assessment, Progress Notes, Consultant Notes, OT Notes, Cross Referral,
      Lab Results, Medical Records, Activity Logs, IPD Billing, Discharge.
- [ ] Entry split button: Stylus is the default, the menu offers Stylus / Type, and the menu stays on
      screen at 1024px.
- [ ] Typed forms (Assessment, Progress, Consultant, OT, Cross Referral): fill, Save, reopen, and the
      values persist. Autofill from previous notes works. Customise opens.
- [ ] Section tools: Templates opens the template picker, Save opens save-as-template, Clear is
      disabled when empty and clears when filled. This covers the Lab Investigation header icons
      (Consultant Notes).
- [ ] Admission Assessment, Add / Edit plus on the part header: Lab Results, Past Medical History and
      Obstetric History open their drawers. The voice chip on Past Medical History starts recording.
- [ ] General Examination segmented Present / Absent (and Normal / Dehydrated) saves the same value
      as legacy.
- [ ] Stylus editor: the "Being filled by" band is one line (scrolls sideways when narrow). Date, Time
      and Period pickers open and save. Letterhead opens the drawer. Save written, then
      Digitize & Save, both work.
- [ ] Previews: Print Preview, print, download. Discharge preview is unchanged legacy.
- [ ] Doctor Agent panel and IPD sidebar unchanged.

## Visual (this round, 09-Dec-2026)

- [ ] Lab results (Assessment preview, digitized notes): the group name sits on the left, the tests
      one per line on the right, and wrapped lines stay under their test. Stacks below 560px.
- [ ] Pregnancy history: a "Gravida N" tag and fact lines per pregnancy, no wide table.
- [ ] Clinical tables (Provisional Diagnosis and others): 14px regular cells.
- [ ] Values are medium weight against regular grey labels, across all previews.
- [ ] Short headings inside record cards (Reason for Referral, Clinical Assessment, Impression &
      Advise, Additional Remarks, Follow up) are semibold, and the text aligns under them.
- [ ] Section clusters inside preview cards have slightly tighter padding.
- [ ] Doctor tag in the band is a tonal violet badge (no ring).

## Known, accepted

- The trailing "|" divider in some fact lines, the "Pallor :" legacy label spacing, the brief blank
  rail icon on the first CDN load, and the duplicate "Endocrinology" (the data has both role and
  department set to it).
