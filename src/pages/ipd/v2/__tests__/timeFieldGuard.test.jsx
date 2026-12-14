/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/**
 * TimeField guard (owner, 14-Dec-2026): the DS DatePicker commits its staged time on any outside
 * mousedown, even while closed, and that staged time is 09:00 until the picker is opened. A click
 * elsewhere on a form must never change the time; a pick made after opening still goes through.
 */
import React from "react";
import { fireEvent, screen } from "@testing-library/react";
import { TimeField } from "../kit/form/Fields";
import { renderV2 } from "./testUtils";

test("an outside click on a closed picker does not change the time", () => {
  const onChange = jest.fn();
  renderV2(
    <div>
      <p>Somewhere else on the form</p>
      <TimeField label="Time" value="13:05" onChange={onChange} />
    </div>,
  );
  fireEvent.mouseDown(screen.getByText("Somewhere else on the form"));
  fireEvent.mouseDown(document.body);
  expect(onChange).not.toHaveBeenCalled();
});

test("after the user opens the picker, committing passes the time on", () => {
  const onChange = jest.fn();
  renderV2(
    <div>
      <p>Outside</p>
      <TimeField label="Time" value="13:05" onChange={onChange} />
    </div>,
  );
  const trigger = screen.getByRole("button", { name: /Time/ });
  fireEvent.pointerDown(trigger);
  fireEvent.click(trigger);
  fireEvent.mouseDown(screen.getByText("Outside"));
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange.mock.calls[0][0]).toBe("13:05");
});
