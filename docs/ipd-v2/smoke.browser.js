/*
 * IPD v2 automated smoke test (browser console / Claude browser pane).
 *
 * Open http://localhost:3000/ipd/inPatients?ipdMock=1&ipdUi=v2, paste this file into the DevTools
 * console, then run:  await ipdSmoke("Demo Typed")  and  await ipdSmoke("Demo Stylus")
 * Each run opens the patient, visits every workspace tab, and checks:
 *   - the tab opens and renders v2 content (no error boundary, no blank card)
 *   - the hero date filter (Progress / Consultant / OT / Cross Referral) mounts and opens
 *   - the entry split button offers Stylus + Type and both routes open their editor
 *   - typed editors render their sections; the stylus editor has the canvas, the one-line
 *     "Being filled by" band, Letterhead, no canvas rotate button, and the editor's orientation
 *   - "All dates" text is gone everywhere
 * It does not save anything. Returns a table of { step, ok, note } and logs it; while it runs,
 * window.ipdSmokeResults holds the checks so far and window.ipdSmokeDone turns true at the end.
 */
window.ipdSmoke = async function ipdSmoke(patient = "Demo Typed") {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const results = [];
  window.ipdSmokeResults = results;
  window.ipdSmokeDone = false;
  const check = (step, ok, note = "") => results.push({ step, ok: !!ok, note });
  const waitFor = async (fn, ms = 8000) => {
    for (let t = 0; t < ms; t += 250) {
      const v = fn();
      if (v) return v;
      await sleep(250);
    }
    return null;
  };
  const listUrl = "/ipd/inPatients?ipdMock=1&ipdUi=v2";
  const tabs = () => [...document.querySelectorAll('nav[aria-label="Patient workspace sections"] button')];
  const openTab = async (name) => {
    const t = await waitFor(() => tabs().find((b) => b.textContent.trim() === name));
    if (!t) return false;
    t.click();
    await sleep(2500);
    return true;
  };
  const errorShown = () => /Something went wrong|Unable to load|Error boundary/i.test(document.body.innerText);
  const backToPatient = async () => {
    // The editor's own back button (history.back() does not leave the stylus editor).
    const back = [...document.querySelectorAll('button[aria-label="Go back"]')].find((b) => b.offsetParent);
    if (back) back.click();
    else window.history.back();
    await sleep(800);
    const leave = [...document.querySelectorAll('[role="alertdialog"] button, [role="dialog"] button')].find((b) =>
      /Leave|Discard|Yes|Exit/i.test(b.textContent)
    );
    if (leave) leave.click();
    await waitFor(() => tabs().length, 8000);
    await sleep(1500);
  };

  // Open the patient from the list.
  if (!/inPatients/.test(location.pathname)) {
    window.history.pushState({}, "", listUrl);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }
  const row = await waitFor(() => [...document.querySelectorAll("tr")].find((r) => r.textContent.includes(patient)), 15000);
  check(`open ${patient}`, row, row ? "" : "patient row not found");
  if (!row) return console.table(results), results;
  [...row.querySelectorAll("button")].find((b) => /Open/.test(b.textContent)).click();
  await waitFor(() => tabs().length, 10000);
  await sleep(2000);

  const names = tabs().map((b) => b.textContent.trim()).filter(Boolean);
  check("workspace tabs", names.length >= 8, names.join(", "));

  for (const name of names) {
    const ok = await openTab(name);
    const card = document.querySelector('[data-shell-scroll]');
    const hasContent = card && card.innerText.trim().length > 20;
    check(`tab: ${name}`, ok && hasContent && !errorShown(), hasContent ? "" : "empty card");
    if (/All dates/.test(document.body.innerText)) check(`no "All dates" on ${name}`, false);

    if (/Progress Notes|Consultant Notes|OT Notes|Cross Referral/.test(name)) {
      const slot = document.getElementById("ipd-v2-hero-tools");
      const trigger = slot && slot.querySelector('button[aria-haspopup="dialog"]');
      check(`${name}: hero date filter`, trigger, trigger ? trigger.textContent.trim() : "missing");
      if (trigger) {
        trigger.click();
        const dlg = await waitFor(() => document.querySelector('[role="dialog"]'), 3000);
        check(`${name}: filter opens`, dlg);
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        await sleep(400);
      }
    }

    // Entry split button (Stylus / Type) where the tab has one.
    const split = document.querySelector('[data-v2-entry-mode] [data-split-part="trigger"]');
    if (split && /Progress Notes|Consultant Notes|OT Notes/.test(name)) {
      split.click();
      await sleep(400);
      const items = [...document.querySelectorAll('[role="menuitem"]')].map((m) => m.textContent.trim());
      check(`${name}: entry menu`, items.some((t) => /Stylus/.test(t)) && items.some((t) => /Type/.test(t)), items.join(" / "));
      const menu = [...document.querySelectorAll('[role="menuitem"]')];
      const menuBox = document.querySelector('[role="menu"]');
      if (menuBox) {
        const r = menuBox.getBoundingClientRect();
        check(`${name}: menu on screen`, r.left >= 0 && r.right <= innerWidth, `${Math.round(r.left)}-${Math.round(r.right)}`);
      }

      // Typed editor.
      menu.find((m) => /Type/.test(m.textContent))?.click();
      const typed = await waitFor(() => document.querySelectorAll('[data-kit="form-section"], section[id], [data-aa-section]').length > 1, 8000);
      check(`${name}: typed editor`, typed && !errorShown());
      await backToPatient();
      await openTab(name);

      // Stylus editor.
      document.querySelector('[data-v2-entry-mode] [data-split-part="trigger"]')?.click();
      await sleep(400);
      [...document.querySelectorAll('[role="menuitem"]')].find((m) => /Stylus/.test(m.textContent))?.click();
      const canvas = await waitFor(() => document.querySelector(".canvas-page-block canvas"), 10000);
      check(`${name}: stylus canvas`, canvas);
      const band = document.querySelector('[data-kit="info-strip"]');
      if (band) check(`${name}: band one line`, band.getBoundingClientRect().height <= 48, `${Math.round(band.getBoundingClientRect().height)}px`);
      check(`${name}: letterhead`, document.querySelector('[aria-label="Letterhead"]'));
      // Rotation (09-Dec-2026): the canvas "Rotate pages" button was removed; the whole editor
      // follows the device orientation instead. Check the button stays gone and the editor scope
      // reports its orientation.
      check(`${name}: no canvas rotate button`, !document.querySelector('[aria-label="Rotate pages"]'));
      const scope = document.querySelector("[data-ipd-v2][data-orientation]");
      check(`${name}: editor orientation`, scope, scope ? scope.getAttribute("data-orientation") : "no data-orientation");
      await backToPatient();
    }
  }

  window.ipdSmokeDone = true;
  console.table(results);
  const failed = results.filter((r) => !r.ok);
  console.log(failed.length ? `${failed.length} check(s) failed` : `All ${results.length} checks passed`);
  return results;
};
