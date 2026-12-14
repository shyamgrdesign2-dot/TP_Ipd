// Placeholder until Written entries use Progress Notes APIs for delete.
// TabRxEntryCard still calls this; toast on failure is handled by the card.

export const deleteTabRxEntry = async (id) => {
  console.info("[tabRxStore] deleteTabRxEntry stub — not persisted yet", id);
  throw new Error("Delete is not wired to Progress Notes yet");
};
