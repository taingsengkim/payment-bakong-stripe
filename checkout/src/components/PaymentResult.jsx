import { Link } from "react-router";
import { money } from "../lib/format";
import { useText } from "../lib/i18n";

export default function PaymentResult({ payment, onRetry, onChangeMethod, busy }) {
  const t = useText();
  if (payment.status === "PAID") {
    return (
      <div className="result">
        <div className="tick" aria-hidden="true">✓</div>
        <h1>{t.orderPaid}</h1>
        <p>{t.paidWith(money(payment.amount, payment.currency), payment.method === "STRIPE" ? "Stripe" : "Bakong KHQR")}</p>
        {payment.transaction_reference && <p className="reference">{t.reference(payment.transaction_reference)}</p>}
        <Link className="button" to="/">{t.continueShopping}</Link>
      </div>
    );
  }
  const expiredQr = payment.method === "BAKONG" && payment.status === "EXPIRED";
  return (
    <div className="result">
      <h1>{expiredQr ? t.qrExpired : t.statuses[payment.status]}</h1>
      <p>{t.retryText}</p>
      <button className="primary" disabled={busy} onClick={() => onRetry(payment.method)}>
        {expiredQr ? t.newQr : t.tryAgain}
      </button>
      <button className="secondary" disabled={busy} onClick={onChangeMethod}>{t.changeMethod}</button>
    </div>
  );
}
