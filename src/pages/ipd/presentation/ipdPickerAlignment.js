// Let the calendar flip first, then shift it inside the viewport when neither
// side of the field has enough room for the full panel.
export const ipdPickerAlignment = {
  offset: [0, 0],
  overflow: { adjustX: 1, adjustY: 1, shiftX: true, shiftY: true },
};
