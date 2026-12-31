import { useEffect, useState } from "react";
import { loadStripe } from "@stripe/stripe-js/pure";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import {
  CheckoutElementsProvider, CheckoutFormProvider, CheckoutForm, ContactDetailsElement, PaymentElement,
  useCheckoutElements, useCheckoutForm,
} from "@stripe/react-stripe-js/checkout";
import { money } from "../lib/format";

const appearance = {
  theme: "stripe",
  variables: {
    colorPrimary: "#1f4fd8",
    colorText: "#141c2e",
    colorDanger: "#b52c3a",
    borderRadius: "10px",
    fontFamily: "system-ui, sans-serif",
    fontSizeBase: "16px",
  },
};

function ElementsPayment({ payment, onComplete, onBusy }) {
  const result = useCheckoutElements();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (result.type === "loading") return <p role="status">Loading payment options…</p>;
  if (result.type === "error") return <p role="alert">{result.error.message}</p>;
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
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={submitting || !checkout.canConfirm}>
        {submitting ? "Confirming…" : "Pay " + money(payment.amount, payment.currency)}
      </button>
    </form>
  );
}

function FormPayment({ onComplete, onBusy }) {
  const result = useCheckoutForm();
  const [error, setError] = useState("");
  if (result.type === "loading") return <p role="status">Loading checkout form…</p>;
  if (result.type === "error") return <p role="alert">{result.error.message}</p>;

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
      {error && <p role="alert">{error}</p>}
    </>
  );
}

export default function StripePayment({ payment, publishableKey, onComplete, onBusy }) {
  const [stripe, setStripe] = useState(null);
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

  if (error) return <p role="alert">{error}</p>;
  if (!stripe) return <p role="status">Connecting to Stripe…</p>;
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
