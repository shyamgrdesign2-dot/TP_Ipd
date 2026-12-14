# Doctor Agent: UX Card System & Scenario Map

> Design brief for the Doctor Agent side-panel card system. Maps every
> user scenario to a card layout, defines what to show/hide per view,
> and establishes the card hierarchy for round-by-round decision-making.
>
> Owner: Design (design@tatvacare.in) | Branch: `ipd-doctor-agent`

---

## 1. The two worlds

The Doctor Agent lives in a right-docked side panel across the entire IPD module.
The doctor moves through two distinct contexts, each with fundamentally different
needs:

| Context | Where | The doctor is thinking... | Agent's job |
|---------|-------|--------------------------|-------------|
| **Ward view** | InPatients list, Discharged, Ward & Bed, Billing | "Which patients need me first?" | Triage: ranked task feed |
| **Patient view** | Inside any patient's detail page | "What happened since I last saw this patient?" | Rounds brief: snapshot + drill-in |

These are not two modes of the same UI. They are two different products sharing
one panel shell.

---

## 2. Agent response pattern

The Doctor Agent and the UI card are two separate layers.

**Agent response (text):** 1-2 lines of context that sit OUTSIDE the card. This
is the agent "speaking" before presenting data. The Dr. Agent spark icon and
branding belong here, in the panel shell.

**UI card:** A self-contained, domain-specific data card that appears BELOW the
agent text. The card has its OWN header (domain icon, domain title, badge) and
knows nothing about the agent branding.

```
+------------------------------------------+
|                                           |
|  [spark] Here's Rohan's latest vitals     |
|  from Nurse Priya's charting at 03:15.    |
|                                           |
|  +--------------------------------------+ |
|  | [activity] Latest Vitals       [^]   | |
|  | 03:15 AM today        [Warning]      | |
|  |--------------------------------------| |
|  |                                      | |
|  | BP: 142/88  HR: 132   SpO2: 88%     | |
|  | Temp: 37.2  RR: 22                  | |
|  |                                      | |
|  |--------------------------------------| |
|  | [Copy all]           [Fill in CPOE]  | |
|  +--------------------------------------+ |
|                                           |
+------------------------------------------+
```

The agent text is optional. For auto-populated cards (patient entry), cards
appear without agent text. For user-invoked cards (pill tap or typed question),
the agent responds with a line of context, then the card.

---

## 3. Card shell anatomy

Every UI card follows one shell. Built entirely from the Tesseract design system.

```
+------------------------------------------+
| HEADER                                    |
| [icon] [title]        [copy] [tag]  [v^] |
+------------------------------------------+
| CONTENT                                   |
| rows / tags / charts / lists / tables     |
+------------------------------------------+
| FOOTER                                    |
| 0, 1, or 2 CTAs                          |
+------------------------------------------+
```

### 3.1 Header

| Element | Description | Implementation |
|---------|-------------|----------------|
| **Icon** | Domain-specific Tesseract bulk icon (activity for vitals, capsule for meds, drop for fluid, etc.). Painted with the AI gradient via the existing `.da-grad-icon` mask. | `<TPIcon variant="bulk">` inside `.da-card-icon` |
| **Title** | Domain name: "Latest Vitals", "Medications", "Fluid Balance". Never "Dr. Agent". | Tesseract SectionCard `title` prop |
| **Copy** | Copy-to-clipboard action for the entire card's data (text serialization). Optional, not on every card. | Icon button, ghost style |
| **Tag** | Status/count badge: "Critical", "2 flagged", "3 active". Color-coded by alert tier. | Tesseract `<Badge variant="soft">` |
| **Collapse chevron** | Expand/collapse toggle. Some cards default expanded, others collapsed. | SectionCard `collapsible` prop |

The header is ALWAYS the Tesseract `<SectionCard>` header wrapped in the
existing liquid-glass shell (`.da-card-glass` with the gradient border stroke).

No pills row in the card. No inline suggestions. The card is a pure data surface.

### 3.2 Content

The content area is flexible. Each card defines its own content layout using
Tesseract components and custom CSS:

| Content type | Component | Used for |
|-------------|-----------|----------|
| **Key-value pairs** | Custom flex rows with label (tertiary color) + value (primary, bold) | Vitals, fluid intake/output, patient meta |
| **Metric chips** | Grid of tappable chips (copy single value) | Vitals grid, risk score grid |
| **Table** | Tesseract table (minimal, compact) or custom mini-table | Lab results, wound list |
| **Med list** | Custom rows with Tesseract `<Divider>` separators | MAR, chemo drugs |
| **Section blocks** | Section heading (uppercase, icon) + body text or chips | Progress note charted sections |
| **Note stack** | Individually collapsible note cards | Multiple nursing/MO notes |
| **Banner** | Full-width alert strip (icon + text, colored background) | Deterioration warning, reaction alert |
| **Text** | Plain paragraph, 12px body text | Nurse's narrative excerpt, free-text notes |
| **Tags row** | Inline tag chips | System findings, status labels |

Section tags: when content is grouped by domain (e.g., "Respiratory",
"Cardiovascular" in a progress note), each section gets a tag-style header
with a Tesseract icon, and the content rows sit below it.

### 3.3 Footer

0, 1, or 2 CTAs. **Never use solid primary buttons.** Only:

| CTA style | Tesseract variant | When to use |
|-----------|-------------------|-------------|
| **Outline** | `variant="outline"` | Primary action that navigates away (e.g., "View in nursing record") |
| **Ghost** | `variant="ghost"` | Secondary action (e.g., "Copy all") |
| **Tonal** | `variant="tonal"` | Soft action (e.g., "View all 4 notes", "Compare with yesterday") |

Footer CTAs use `size="sm"` and `radius="10"` (matching existing card CTA style).
Left-aligned secondary, right-aligned primary (if two CTAs).

---

## 4. Ward view: the triage board

### 4.1 What the doctor needs here

The doctor has 15-30 admitted patients. Morning rounds haven't started. They open
the IPD board and glance at the agent panel to answer one question:

> "Who needs me first, and why?"

They do NOT need:
- A chat input (there is nothing to ask at ward level)
- Suggestion pills (the only action is scanning the list)
- A welcome screen with canned cards

They DO need:
- A ranked list of actionable items across ALL their patients
- Visual severity tiers so critical items jump out
- One tap to navigate to the patient

### 4.2 Ward view layout

```
+------------------------------------------+
|  [spark] Dr. Agent            [minimize]  |
|  ---------------------------------------- |
|  Your in-patients                         |
|  What needs your attention right now.     |
|  ---------------------------------------- |
|                                           |
|  TASK FEED (full height, scrollable)      |
|                                           |
|  [!] Rohan K. - Bed 613                  |
|      SpO2 dropped to 88%, HR 132         |
|      Nurse SOS 12 min ago       [Urgent]  |
|                                           |
|  [!] Test Patient - Bed 621               |
|      2 meds missed (Heparin, Ceftriaxone) |
|      MAR exception              [Urgent]  |
|                                           |
|  [~] Abhyuday S. - A15X                  |
|      RBS 320 mg/dL, sliding scale given   |
|      Diabetic alert              [Today]  |
|                                           |
|  [~] Karthik J. - BED_1                  |
|      Fluid balance +1200ml (24h)          |
|      Review I/O                  [Today]  |
|                                           |
|  [i] Anusha - Gen-002                    |
|      New nursing note (night shift)       |
|      Progress update              [Info]  |
|                                           |
|  --- end of tasks ---                     |
|                                           |
|  "All caught up" when 0 tasks             |
|                                           |
+------------------------------------------+
```

### 4.3 Task types and ranking

| Priority | Source | Example | Badge |
|----------|--------|---------|-------|
| **Urgent** | Nurse SOS / critical vital breach / transfusion reaction / critical lab | "SpO2 88%, HR 132" | Red |
| **Today** | Missed/held medication / hyperglycemia / fluid overload / wound deterioration / abnormal lab | "2 doses missed: Heparin, Ceftriaxone" | Amber |
| **Info** | New nursing note / discharge readiness / bed transfer | "Night shift note by Nurse Priya" | Grey |

**Ranking:** Urgent first (newest within tier), then Today, then Info.

### 4.4 Task interaction

Tap any task row: navigate to that patient's detail page. The agent panel
auto-populates with that patient's cards. No multi-select, no bulk actions.

### 4.5 What we remove from ward view (vs. current)

| Current element | Decision | Reason |
|-----------------|----------|--------|
| Chat input box | **Remove** | Nothing to ask at ward level |
| Suggestion pills | **Remove** | One view, one purpose |
| Welcome canned cards (2x2 grid) | **Remove** | Task feed replaces it |
| Gradient wash background | **Keep** | Brand identity, subtler |

---

## 5. Patient view: minimum viable card set

### 5.1 Design principle: minimum, not maximum

We start with the smallest set of cards that answers the doctor's core rounds
questions without any breakage. Every card in this set must work reliably with
the data we already have. No aspirational cards, no "we'll wire this later".

### 5.2 Auto-populated cards (3 cards, always shown)

When the doctor enters a patient's page, the panel shows exactly 3 cards
without any interaction. No welcome screen. No "what would you like to know?".

**Card 1: Rounds Snapshot**

The single most important card. Answers "stable or deteriorating?" in 5 seconds.

```
+------------------------------------------+
| [activity] Rounds Snapshot                |
| Day 3 of stay              [Critical]    |
|------------------------------------------|
|                                           |
| ! SpO2 trending down: 95 > 92 > 88%     |
|   over 4h. HR elevated 132.              |
|                                           |
|   UHID     12345                          |
|   Ward     General                        |
|   Bed      613                            |
|   Stay     Day 3                          |
|                                           |
|   BP       142/88                         |
|   HR       132          <- red            |
|   SpO2     88%          <- red            |
|   Temp     37.2C                          |
|   RR       22                             |
|                                           |
|   Fluid    +800ml                         |
|   MAR      1 missed                       |
|   Labs     2 flagged (1 crit)             |
|                                           |
|   Braden   12 (Warning)                   |
|   Falls    48                             |
|                                           |
| ! Red flags: SpO2 <90%, Tachycardia,     |
|   K+ 6.2 critical high                   |
|                                           |
|   "Patient restless since 2am. O2        |
|   increased to 4L." - Nurse Priya, 03:15 |
|                                           |
|------------------------------------------|
| [View nursing record]                    |
+------------------------------------------+
```

- **Always expanded, never collapsible.** This is the lead card.
- **Deterioration banner** (top, red/amber background) only when alert engine
  trips a critical/warning threshold. Not shown for stable patients.
- **Red flags line** only when present. Stable patients skip this row entirely.
- **Overnight excerpt** is the last 1-2 sentences of the latest nursing note.
- **Footer:** One ghost CTA: "View nursing record" (opens the print sidebar).
- **Tag:** Tier badge (Critical/Warning/Stable). Green "Stable" for normal.

**Card 2: Nursing Progress Notes**

What happened since the doctor last visited. The nurse's own words.

```
+------------------------------------------+
| [note-2] Nursing Progress Notes           |
| Since last visit             [2 notes]   |
|------------------------------------------|
|                                           |
|  > Progress Note 1            [Night]    |
|    03:15 AM, Jul 15                      |
|    By: Nurse Priya                       |
|                                           |
|    VITALS                                |
|    BP 138/85  HR 128  SpO2 88%           |
|                                           |
|    RESPIRATORY                           |
|    Mild distress, SpO2 dropping          |
|                                           |
|    GENERAL CONDITION                     |
|    Restless, O2 increased to 4L          |
|                                           |
|    NURSING PLAN                          |
|    Monitor SpO2 hourly, inform doctor    |
|                                           |
|  > Progress Note 2 (collapsed)   [Eve]  |
|                                           |
|------------------------------------------|
| [View all 2 notes]                       |
+------------------------------------------+
```

- **Collapsible.** Default expanded.
- Newest note expanded, older notes collapsed (accordion within the card).
- Each note shows: shift badge, timestamp, author, then section blocks
  (Vitals as chips, each charted domain as a section tag + body text).
- **Footer:** One tonal CTA: "View all N notes" (opens the print sidebar
  with all notes rendered as a printable sheet).
- **Tag:** Count badge (neutral tone).

**Card 3: Latest Vitals**

The numbers. One glance, threshold-colored.

```
+------------------------------------------+
| [activity] Latest Vitals           [copy]|
| 03:15 AM today              [Warning]   |
|------------------------------------------|
|                                           |
|  +--------+ +--------+ +--------+       |
|  | BP     | | HR     | | SpO2   |       |
|  | 142/88 | | 132  ! | | 88%  ! |       |
|  +--------+ +--------+ +--------+       |
|  +--------+ +--------+                   |
|  | Temp   | | RR     |                   |
|  | 37.2   | | 22     |                   |
|  +--------+ +--------+                   |
|                                           |
|------------------------------------------|
| [Copy all]                               |
+------------------------------------------+
```

- **Collapsible.** Default expanded.
- Uses the metric chip grid (3 columns). Each chip tappable to copy one value.
- Threshold coloring on each chip: red border/text for critical, amber for warning.
- **Copy** icon in the header copies all vitals as formatted text.
- **Footer:** One ghost CTA: "Copy all".
- **Tag:** Worst tier badge across all vitals.

### 5.3 Conditional cards (shown only when data exists AND is relevant)

These cards appear below the 3 core cards, only when the patient has data
for that domain. They do NOT appear for every patient.

**Flagged Labs**

```
+------------------------------------------+
| [ai-flask] Flagged Labs                  |
| Today                    [2 flagged]  [v]|
|------------------------------------------|
|                                           |
|  TEST       VALUE        REF             |
|  K+         6.2 ^        3.5-5.0        |
|  Hb         8.2 v        12-16          |
|                                           |
+------------------------------------------+
```

- **Show when:** Any lab result is flagged H/L or critical.
- **Collapsed by default** unless a critical lab exists (then expanded).
- Uses compact table. "^" = high, "v" = low.
- **Tag:** "{N} flagged" (critical tone if any critical, else warning).
- **No footer CTAs** in minimum build.

**Fluid Balance**

```
+------------------------------------------+
| [drop] Fluid Balance                     |
| Today (24h)              [Warning]    [v]|
|------------------------------------------|
|                                           |
|  Intake      2200 ml                      |
|  Output      1400 ml                      |
|  Net         +800 ml    <- amber          |
|                                           |
+------------------------------------------+
```

- **Show when:** Fluid balance data exists for this patient today.
- **Collapsed by default** unless net balance trips the threshold (then expanded).
- Key-value rows. Net value colored by `fluidTier()`.
- **Tag:** Tier badge if abnormal, neutral if within range.
- **No footer CTAs** in minimum build.

**Diabetic Chart**

```
+------------------------------------------+
| [chart-2] Diabetic Chart                 |
| Latest reading           [Warning]    [v]|
|------------------------------------------|
|                                           |
|  RBS        280 mg/dL   <- amber          |
|  Status     High                          |
|  Time       06:30 AM                      |
|                                           |
|  Insulin    8U SC (sliding scale)         |
|                                           |
|  Trend      180 > 220 > 280 (12h)        |
|                                           |
+------------------------------------------+
```

- **Show when:** Patient has diabetic chart entries.
- **Collapsed by default** unless blood sugar is in warning/critical range.
- Key-value rows + text for trend.
- **Tag:** Status-based tier badge from `bgTier()`.

### 5.4 On-demand cards (invoked via pill or chat)

These cards are NOT auto-shown. The doctor explicitly asks for them. They
appear below the auto-populated cards when invoked.

| Card | Pill label | Data source | Content type |
|------|-----------|-------------|-------------|
| **Full MAR** | "Medications" | `e.mar` | Med list (name, dose, timing, status per dose) |
| **Risk Scores** | "Risk scores" | `e.risk` | Key-value (Braden, Falls, GCS, VIP with tier) |
| **Patient Info** | "Patient info" | `e.patient` | Key-value (UHID, gender/age, ward, consultant, diagnosis) |
| **Dialysis** | "Dialysis" | `e.dialysis` | Key-value (status, modality, UF goal/achieved, post-vitals) |
| **Blood Transfusion** | "Transfusion" | `e.transfusion` | Key-value (status, component, reaction watch) |
| **Wounds** | "Wounds" | `e.wounds` | Table (region, type/stage, condition) |
| **Infection Control** | "Infection" | `e.infection` | Key-value (alerts, isolation, screening) |
| **ICU Progress** | "ICU" | `e.icu` | Key-value (ventilator, GCS, hemodynamics, lines) |
| **Chemotherapy** | "Chemo" | `e.chemo` | Key-value (regimen, cycle, toxicities) + med list |

These use the same card shell. They appear with the agent text line:
"Here's the MAR for Rohan. 8 active orders, 1 missed dose."

### 5.5 Alert-engine promotion

When a conditional card's data trips a critical or warning threshold, the card
auto-promotes:
- It moves from "conditional/collapsed" to "expanded, positioned after the
  Rounds Snapshot" (before Nursing Notes).
- The Rounds Snapshot's red-flags line already mentions it.
- The promoted card gives the full detail.

Example: Patient has a critical lab (K+ 6.2). The Flagged Labs card auto-promotes
to position 2, expanded, with the critical badge visible. The doctor sees
Snapshot -> Labs -> Notes -> Vitals.

### 5.6 Patient view layout (complete)

```
+------------------------------------------+
|  [spark] Dr. Agent            [minimize]  |
|  ---------------------------------------- |
|  Rohan Krishnan Patil                     |
|  Male, 7y | General Ward / Bed-613        |
|  ---------------------------------------- |
|                                           |
|  AUTO-POPULATED CARDS                     |
|                                           |
|  [Rounds Snapshot]           <- always    |
|  [Flagged Labs]              <- promoted  |
|  [Nursing Progress Notes]    <- always    |
|  [Latest Vitals]             <- always    |
|  [Fluid Balance]             <- if data   |
|  [Diabetic Chart]            <- if data   |
|                                           |
|  ---------------------------------------- |
|  [pills: only domains with data]         |
|  ---------------------------------------- |
|  [input: "Ask about Rohan's data..."]    |
|                                           |
+------------------------------------------+
```

The pills bar shows only domains that have data for this patient. No pills
for empty data domains. The chat input stays for drill-in questions.

---

## 6. User scenarios (minimum viable)

### Scenario 1: Morning rounds start

**Actor:** Dr. Sheela, 14 admitted patients

1. Opens IPD InPatients. Agent panel shows the **task feed**.
2. Sees: 1 Urgent (Rohan, SpO2 dropped), 2 Today (missed meds, high sugar),
   1 Info (new nursing note).
3. Taps the urgent task for Rohan. App navigates to Rohan's patient page.
4. Agent panel auto-populates:
   - **Rounds Snapshot**: Critical badge, deterioration banner, red flags.
   - **Flagged Labs**: Auto-promoted (K+ critical). Expanded.
   - **Nursing Progress Notes**: 2 notes since last visit. Newest expanded.
   - **Latest Vitals**: SpO2 88% red, HR 132 red.
   - **Fluid Balance**: +800ml, amber.
5. She reads the snapshot (5 seconds), scans the nurse's note (10 seconds),
   checks the labs (5 seconds). Total: 20 seconds per patient for a critical
   case.
6. She taps back. Task feed updates.

### Scenario 2: Stable patient

**Actor:** Dr. Sheela visits Anusha (Day 2, post-op, stable)

1. Taps Anusha from the ward list (Info badge: "new night note").
2. Agent panel auto-populates:
   - **Rounds Snapshot**: Green "Stable" badge. No deterioration banner. No
     red flags. Vitals normal. MAR all given. No flagged labs.
   - **Nursing Progress Notes**: 1 note (night shift, routine).
   - **Latest Vitals**: All normal, no color.
   - No conditional cards (no flagged labs, no fluid concern, no diabetic data).
3. She glances at the snapshot, reads the one-liner from the note. Moves on.
   Total: 10 seconds for a stable patient.

### Scenario 3: Diabetic patient

**Actor:** MO visits Abhitest (diabetic, sugar swings)

1. Agent panel auto-populates:
   - **Rounds Snapshot**: Warning badge. At-a-glance: "RBS: 280" amber.
   - **Diabetic Chart**: Auto-promoted (blood sugar 280 = warning). Expanded.
     Shows: latest RBS 280, status High, insulin given 8U, trend 180>220>280.
   - **Nursing Progress Notes**: 1 note.
   - **Latest Vitals**: Normal except for context.
2. MO taps "Medications" pill to see the full MAR (insulin orders).
3. Agent responds: "Here's the MAR for Abhitest. 6 active orders." then the
   MAR card appears below the existing cards.

### Scenario 4: Nurse communicates to doctor (async)

**Actor:** Night shift Nurse Priya, patient Rohan deteriorating at 2 AM

Nurse Priya charts in the nursing HIMS:
- Vitals: SpO2 88%, HR 132 (trips critical threshold).
- Nursing note: "Patient restless, SpO2 dropping, O2 increased to 4L."

What Dr. Sheela sees the next morning:
- **Ward task feed:** Rohan at the top, Urgent badge, "SpO2 88%, HR 132."
- **Patient view:** Rounds Snapshot has the deterioration banner and red flags
  from the nurse's charting. The nursing note is the overnight excerpt.

The nurse communicates by charting. The agent surfaces it ranked by severity.

---

## 7. Card design rules

### 7.1 Shell

- Every card uses the existing `.da-card-glass` wrapper (gradient border stroke,
  liquid-glass sheen) + Tesseract `<SectionCard>` for the header.
- The `.da-card-icon` (AI gradient painted bulk icon) stays.
- SectionCard props: `collapsible`, `bordered={false}`, `divided={false}`,
  `headerFill="none"`, `surface="transparent"`.

### 7.2 Content

- All content built from Tesseract components + custom layout CSS.
- No inline styles for text sizing/coloring. Use CSS classes scoped under
  `.da-panel` so the agent's own styles never leak into the host app.
- Section tags: uppercase, 10.5px, with a Tesseract linear icon, background
  `var(--tesseract-slate-100)`, border-radius 5px.
- Body text: 12px, line-height 17px, `var(--tesseract-fg-primary)`.
- Labels: 12px, `var(--tesseract-fg-tertiary)`.
- Values: 12px, font-weight 600, `var(--tesseract-fg-primary)`.
- Critical values: color `var(--tesseract-error-500)`.
- Warning values: color `var(--tesseract-warning-600)`.

### 7.3 Footer CTAs

- **Never** `variant="solid"` with `theme="primary"` (the filled blue button).
- Use: `outline`, `ghost`, or `tonal` only.
- `size="sm"`, `radius="10"`.
- Left icon via `<TPIcon variant="bulk">`.
- Max 2 CTAs per card.

### 7.4 Threshold coloring

Values colored by alert engine thresholds:
- **Red:** Critical range (SpO2 < 90, HR > 130, K+ > 6.0, etc.)
- **Amber:** Warning range (SpO2 < 95, HR > 120, etc.)
- **Default:** Normal range (no special color)

Normal values are visually quiet. Only abnormal values draw the eye.

### 7.5 Collapse defaults

| Card | Default state | Reason |
|------|--------------|--------|
| Rounds Snapshot | **Always expanded, not collapsible** | The lead card, always visible |
| Nursing Progress Notes | Expanded | Doctor always reads the notes |
| Latest Vitals | Expanded | Core rounds data |
| Flagged Labs (promoted) | Expanded | Critical data promoted |
| Flagged Labs (not promoted) | Collapsed | Present but not urgent |
| Fluid Balance | Collapsed (expanded if warning) | Conditional |
| Diabetic Chart | Collapsed (expanded if warning) | Conditional |
| Any on-demand card | Expanded | Doctor explicitly asked for it |

### 7.6 Information density by acuity

| Acuity | What the doctor sees | Feel |
|--------|---------------------|------|
| **Critical** | Snapshot (red) + promoted cards + notes + vitals + conditional | Dense. Multiple expanded cards. The doctor needs all of it. |
| **Warning** | Snapshot (amber) + 1 promoted card + notes + vitals | Medium. One extra card beyond the base set. |
| **Stable** | Snapshot (green) + notes + vitals | Sparse, calm, fast to scan. |

---

## 8. What we deliberately exclude (anti-dump rules)

| Excluded | Reason |
|----------|--------|
| Full vitals history on the snapshot | Latest + trend only; full series on demand |
| Normal-range labs | Only flagged/critical labs appear |
| Every nursing note narrative | Last 1-2 notes; the rest in the print view |
| Stable/normal conditional domains | A normal sugar/wound stays hidden until asked |
| The doctor's own orders | Agent shows nursing's response (MAR status), not the CPOE |
| AI-generated summaries | Every value traceable to a nurse's charting |
| Pills inside cards | The card is a data surface, not a navigation hub |
| Solid primary CTAs | Too aggressive for a companion panel |

---

## 9. Build phases (minimum first)

### Phase 1: Ward task feed

- [ ] Task aggregation engine (scan all patients' nursing data, rank by priority)
- [ ] Replace ward welcome screen with the task feed
- [ ] Task row component: patient name, bed, one-line summary, priority badge
- [ ] Tap-to-navigate: task row -> patient page
- [ ] Empty state: "All caught up"
- [ ] Remove chat input and pills from ward view

### Phase 2: Patient auto-populated cards

- [ ] Remove welcome/canned-card screen for patient view
- [ ] Auto-populate 3 core cards on patient entry
- [ ] Conditional card visibility (only show with data)
- [ ] Alert-engine promotion (critical/warning cards jump position)
- [ ] Pill bar: hide pills for empty data domains

### Phase 3: Card content refinement (section by section)

- [ ] Review each card's content layout with design
- [ ] Finalize section tag styling
- [ ] Finalize table component for labs/wounds
- [ ] Finalize metric chip styling for vitals
- [ ] Test on real nursing data (not mocks)

### Phase 4: Backend wiring

- [ ] Wire `fetchDoctorTasks()` to real ward-level aggregation
- [ ] Add trend data for vitals (sparkline)
- [ ] Add nurse SOS/escalation events
- [ ] Add diet/NPO status
