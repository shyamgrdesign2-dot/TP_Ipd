/**
 * patientDetails.claim_submit_payment: the amount for the claim page's Final bill.
 * The backend does the calculation. Null when it did not send one (older backend,
 * nothing to claim yet), so the page keeps its approved-amount seed.
 * packageAmount = the bill when an LM100 discharge is changed back to a normal one.
 */
export function readClaimPayment(progress = {}) {
  const body = progress?.claim_submit_payment === undefined && progress?.data ? progress.data : progress;
  const payment = body?.claim_submit_payment;
  const amount = Number(payment?.amount);
  if (!payment || !Number.isFinite(amount)) return null;
  return {
    amount,
    packageAmount: payment.source === "lm100" ? payment.package_amount ?? null : amount,
  };
}
