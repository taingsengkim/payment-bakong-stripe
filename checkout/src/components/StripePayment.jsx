import { useEffect, useState } from "react";
import { loadStripe } from "@stripe/stripe-js/pure";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import {
  CheckoutElementsProvider, CheckoutFormProvider, CheckoutForm, ContactDetailsElement, PaymentElement,
  useCheckoutElements, useCheckoutForm,
} from "@stripe/react-stripe-js/checkout";
import { money } from "../lib/format";
import { isDark } from "../lib/theme";
import { useText } from "../lib/i18n";
import ErrorMessage from "./ErrorMessage";

const appearanceFor = (dark) => ({
  theme: dark ? "night" : "stripe",
  variables: {
    colorPrimary: dark ? "#e5e5e5" : "#171717",
    colorBackground: dark ? "#171717" : "#ffffff",
    colorText: dark ? "#fafafa" : "#0a0a0a",
    colorDanger: dark ? "#ff6467" : "#e7000b",
    borderRadius: "8px",
    fontFamily: "system-ui, sans-serif",
    fontSizeBase: "15px",
  },
});

function ElementsPayment({ payment, onComplete, onBusy }) {
  const t = useText();
  const result = useCheckoutElements();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (result.type === "loading") return <p role="status">{t.loadingPayment}</p>;
  if (result.type === "error") return <ErrorMessage>{result.error.message}</ErrorMessage>;
  const { checkout } = result;

  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    onBusy(true);
    setError("");
    try {
      const response = await checkout.confirm({ redirect: "if_required" });
      if (response.type === "error") setError(response.error.message);
      else onComplete();
    } catch {
      setError("Unable to confirm payment. Check your connection and try again.");
    } finally {
      onBusy(false);
      setSubmitting(false);
    }
  }

  return (
    <form className="stripe-form" onSubmit={submit}>
      <ContactDetailsElement />
      <PaymentElement options={{ layout: "accordion" }} />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <button className="primary" disabled={submitting || !checkout.canConfirm}>
        {submitting ? t.confirming : t.pay(money(payment.amount, payment.currency))}
      </button>
    </form>
  );
}

function FormPayment({ onComplete, onBusy }) {
  const t = useText();
  const result = useCheckoutForm();
  const [error, setError] = useState("");
  if (result.type === "loading") return <p role="status">{t.loadingPayment}</p>;
  if (result.type === "error") return <ErrorMessage>{result.error.message}</ErrorMessage>;

  async function confirm(event) {
    onBusy(true);
    setError("");
    try {
      const response = await result.checkout.confirm({ formConfirmEvent: event, redirect: "if_required" });
      if (response.type === "error") setError(response.error.message);
      else onComplete();
    } catch {
      setError("Unable to confirm payment. Check your connection and try again.");
    } finally {
      onBusy(false);
    }
  }

  return (
    <>
      <CheckoutForm onConfirm={confirm} />
      {error && <ErrorMessage>{error}</ErrorMessage>}
    </>
  );
}

export default function StripePayment({ payment, publishableKey, onComplete, onBusy }) {
  const t = useText();
  const [stripe, setStripe] = useState(null);
  // Stripe reads this once, when its form opens.
  const [appearance] = useState(() => appearanceFor(isDark()));
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    loadStripe(publishableKey).then((instance) => {
      if (active) setStripe(instance);
    }).catch(() => {
      if (active) setError("Stripe could not load. Check your connection and reload the page.");
    });
    return () => { active = false; };
  }, [publishableKey]);

  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  if (!stripe) return <p role="status">{t.connectingStripe}</p>;
  const clientSecret = payment.client_secret;
  if (payment.ui_mode === "embedded_page") {
    return (
      <EmbeddedCheckoutProvider stripe={stripe} options={{ clientSecret, onComplete }}>
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
    );
  }
  if (payment.ui_mode === "form") {
    return (
      <CheckoutFormProvider stripe={stripe} options={{ clientSecret, appearance }}>
        <FormPayment onComplete={onComplete} onBusy={onBusy} />
      </CheckoutFormProvider>
    );
  }
  return (
    <CheckoutElementsProvider stripe={stripe} options={{ clientSecret, elementsOptions: { appearance } }}>
      <ElementsPayment payment={payment} onComplete={onComplete} onBusy={onBusy} />
    </CheckoutElementsProvider>
  );
}
