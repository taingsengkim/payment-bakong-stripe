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
import { STRIPE_MODES } from "../lib/stripeModes";

// Stripe's libraries load only when the customer pays with Stripe.
const StripePayment = lazy(() => import("../components/StripePayment"));

function PaymentStep({ checkout }) {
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
        <h1>Pay with Bakong KHQR</h1>
        <BakongPayment key={payment.id} payment={payment} onExpiry={checkout.checkNow} />
      </>
    );
  }
  if (confirming) {
    return (
      <>
        <h1>Confirming your payment</h1>
        <p role="status">Waiting for Stripe to confirm your payment.</p>
      </>
    );
  }
  return (
    <>
      <h1>Pay with Stripe</h1>
      {payment.client_secret ? (
        <Suspense fallback={<p role="status">Connecting to Stripe…</p>}>
          <StripePayment key={payment.id} payment={payment} publishableKey={order.publishable_key}
            onBusy={checkout.setBusy} onComplete={checkout.onStripeComplete} />
        </Suspense>
      ) : (
        <button className="primary" disabled={busy} onClick={() => checkout.pay("STRIPE")}>Resume Stripe checkout</button>
      )}
      <button className="secondary" disabled={busy} onClick={checkout.changeMethod}>
        Cancel and change payment method
      </button>
    </>
  );
}

function Checkout({ orderId }) {
  const [params] = useSearchParams();
  const signedIn = useSignedIn();
  const mode = params.get("ui_mode");
  const checkout = useCheckout(orderId, {
    returnPaymentId: params.get("payment_id"),
    initialMode: Object.hasOwn(STRIPE_MODES, mode) ? mode : "elements",
  });
  const { order, payment, error, busy } = checkout;

  if (!order && error && !signedIn) return <SignInCard error={error} />;
  if (!order) {
    return (
      <section className="entry">
        {error ? (
          <>
            <h1>Unable to open checkout</h1>
            <p role="alert">{error}</p>
            <Link to="/">Back to the store</Link>
          </>
        ) : <p role="status">Loading your order…</p>}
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
          {error && <p role="alert">{error}</p>}
          {busy && <p role="status">Please wait…</p>}
        </section>
      </div>
    </>
  );
}

export default function CheckoutPage() {
  const { orderId } = useParams();
  const signedIn = useSignedIn();
  // The server accepts demo orders without an account when CHECKOUT_DEMO is on.
  if (!signedIn && !orderId.startsWith("demo-order")) return <SignInCard />;
  return (
    <>
      <title>Checkout · ISTAD Store</title>
      <Checkout key={orderId} orderId={orderId} />
    </>
  );
}
