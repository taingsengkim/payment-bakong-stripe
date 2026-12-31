import { lazy, Suspense } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import BakongPayment from "../components/BakongPayment";
import MethodPicker from "../components/MethodPicker";
import OrderSummary from "../components/OrderSummary";
import PaymentResult from "../components/PaymentResult";
import SignInCard from "../components/SignInCard";
import Steps from "../components/Steps";
import { useCheckout } from "../hooks/useCheckout";
import { useSignedIn } from "../lib/session";
import { useText } from "../lib/i18n";
import ErrorMessage from "../components/ErrorMessage";

// Stripe's libraries load only when the customer pays with Stripe.
const StripePayment = lazy(() => import("../components/StripePayment"));

function PaymentStep({ checkout }) {
  const t = useText();
  const { order, payment, busy, confirming } = checkout;
  if (!payment) {
    return (
      <MethodPicker mode={checkout.mode} setMode={checkout.setMode} onSelect={checkout.pay} busy={busy}
        stripeAvailable={Boolean(order.publishable_key)} />
    );
  }
  if (payment.status !== "PENDING") {
    return (
      <PaymentResult payment={payment} busy={busy} onRetry={checkout.pay} onChangeMethod={checkout.changeMethod} />
    );
  }
  if (payment.method === "BAKONG") {
    return (
      <>
        <h1>{t.payWithBakong}</h1>
        <BakongPayment key={payment.id} payment={payment} onExpiry={checkout.checkNow} />
      </>
    );
  }
  if (confirming) {
    return (
      <>
        <h1>{t.confirmingTitle}</h1>
        <p role="status">{t.confirmingText}</p>
      </>
    );
  }
  return (
    <>
      <h1>{t.payWithStripe}</h1>
      {payment.client_secret ? (
        <Suspense fallback={<p role="status">{t.connectingStripe}</p>}>
          <StripePayment key={payment.id} payment={payment} publishableKey={order.publishable_key}
            onBusy={checkout.setBusy} onComplete={checkout.onStripeComplete} />
        </Suspense>
      ) : (
        <button className="primary" disabled={busy} onClick={() => checkout.pay("STRIPE")}>{t.resumeStripe}</button>
      )}
      <button className="secondary" disabled={busy} onClick={checkout.changeMethod}>
        {t.cancelStripe}
      </button>
    </>
  );
}

function Checkout({ orderId }) {
  const t = useText();
  const [params] = useSearchParams();
  const signedIn = useSignedIn();
  const mode = params.get("ui_mode");
  const checkout = useCheckout(orderId, {
    returnPaymentId: params.get("payment_id"),
    initialMode: Object.hasOwn(t.modes, mode) ? mode : "elements",
  });
  const { order, payment, error, busy } = checkout;

  if (!order && error && !signedIn) return <SignInCard error={error} />;
  if (!order) {
    return (
      <section className="entry">
        {error ? (
          <>
            <h1>{t.checkoutFailed}</h1>
            <ErrorMessage>{error}</ErrorMessage>
            <Link to="/">{t.backToStore}</Link>
          </>
        ) : <p role="status">{t.loadingOrder}</p>}
      </section>
    );
  }
  return (
    <>
      <Steps current={payment?.status === "PAID" ? 2 : 1} />
      <div className="checkout">
        <OrderSummary order={order} />
        <section className="payment">
          <PaymentStep checkout={checkout} />
          {error && <ErrorMessage>{error}</ErrorMessage>}
          {busy && <p role="status">{t.pleaseWait}</p>}
        </section>
      </div>
    </>
  );
}

export default function CheckoutPage() {
  const t = useText();
  const { orderId } = useParams();
  const signedIn = useSignedIn();
  // The server accepts demo orders without an account when CHECKOUT_DEMO is on.
  if (!signedIn && !orderId.startsWith("demo-order")) return <SignInCard />;
  return (
    <>
      <title>{t.checkout}</title>
      <Checkout key={orderId} orderId={orderId} />
    </>
  );
}
