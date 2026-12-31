import { Link } from "react-router";
import { money } from "../lib/format";

export default function PaymentResult({ payment, onRetry, onChangeMethod, busy }) {
  if (payment.status === "PAID") {
    return (
      <div className="result">
        <div className="tick" aria-hidden="true">✓</div>
        <h1>Order paid</h1>
        <p>{money(payment.amount, payment.currency)} paid with {payment.method === "STRIPE" ? "Stripe" : "Bakong KHQR"}.</p>
        {payment.transaction_reference && <p className="reference">Reference {payment.transaction_reference}</p>}
        <Link className="button-link" to="/">Continue shopping</Link>
      </div>
    );
  }
  const expiredQr = payment.method === "BAKONG" && payment.status === "EXPIRED";
  return (
    <div className="result">
      <h1>{expiredQr ? "QR expired" : "Payment " + payment.status.toLowerCase()}</h1>
      <p>Choose a payment method to try again.</p>
      <button className="primary" disabled={busy} onClick={() => onRetry(payment.method)}>
        {expiredQr ? "Generate a new QR" : "Try again"}
      </button>
      <button className="secondary" disabled={busy} onClick={onChangeMethod}>Change payment method</button>
    </div>
  );
}
