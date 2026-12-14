# LM100 multi-stay: ask for Pm-Abha

The portal UI (`Lm100StaysCard`) supports several room / ward stays before surgery under LM100.
The current backend contract accepts one `lm100` object. The portal keeps working against it today.

## What the portal sends

One stay, the contract that exists today:

```json
"lm100": { "stratification": { "code": "STRAT006a" }, "startDate": "...", "endDate": "...", "days": 3 }
```

More than one stay, only after the backend opts in:

```json
"lm100": { "stays": [
  { "stratification": { "code": "STRAT006a" }, "startDate": "...", "endDate": "...", "days": 1 },
  { "stratification": { "code": "STRAT006c" }, "startDate": "...", "endDate": "...", "days": 2 }
] }
```

`finalBillAmount` = sum of `rate x days`. `actualLengthOfStayDays` = sum of `days`.

## What we need

1. Accept `lm100.stays[]` (same per-stay checks as today, plus: stays must not overlap).
2. Build one LM100 claim item per stay, or one item with the summed quantity if the payer needs a single stratification. NHA to confirm.
3. Return `rules.lama_before_surgery.lm100.allow_multiple_stays: true` in `get-claim-requirements`. The "Add room / ward stay" button appears only when this is `true`.
