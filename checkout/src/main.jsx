import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { cancelPayment, createPayment, getOrder, getPayment, money } from "./api";
import StripePayment from "./StripePayment";
import BakongPayment from "./BakongPayment";
import { ProductPhoto } from "./ProductPhoto";
import { loadOrderItems } from "./cart";
import Shop, { Login, SignInReturn, login } from "./Shop";
import ProfileMenu from "./ProfileMenu";
import "./style.css";

const params = new URLSearchParams(location.search);
const orderId = params.get("order_id")?.trim();
const returnPaymentId = params.get("payment_id");
const modes = { elements: "Elements", form: "Checkout form", embedded_page: "Embedded page" };
const initialMode = Object.hasOwn(modes, params.get("ui_mode")) ? params.get("ui_mode") : "elements";

function MethodPicker({ mode, setMode, onSelect, stripeAvailable, busy }) {
  return (
    <>
      <h1>Choose how to pay</h1>
      <div className="methods">
        <button className="method" disabled={busy} onClick={() => onSelect("BAKONG")}>
          <span className="mark khqr">KHQR</span>
          <span><strong>Bakong KHQR</strong><small>Scan with your bank app</small></span>
          <span className="arrow" aria-hidden="true">›</span>
        </button>
        <button className="method" disabled={busy || !stripeAvailable} onClick={() => onSelect("STRIPE")}>
          <span className="mark stripe">S</span>
          <span><strong>Stripe</strong><small>Card and other available methods</small></span>
          <span className="arrow" aria-hidden="true">›</span>
        </button>
      </div>
      {stripeAvailable ? (
        <div className="mode">
          <label htmlFor="mode">Stripe checkout</label>
          <select id="mode" value={mode} onChange={(event) => setMode(event.target.value)} disabled={busy}>
            {Object.entries(modes).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
          </select>
        </div>
      ) : <p className="muted">Stripe is unavailable until the server is configured with test keys.</p>}
    </>
  );
}

function Result({ payment, onRetry, busy }) {
  if (payment.status === "PAID") {
    return (
      <div className="result">
        <div className="tick" aria-hidden="true">✓</div>
        <h1>Order paid</h1>
        <p>{money(payment)} paid with {payment.method === "STRIPE" ? "Stripe" : "Bakong KHQR"}.</p>
        {payment.transaction_reference && <p className="reference">Reference {payment.transaction_reference}</p>}
        <a className="button-link" href="/checkout/">Continue shopping</a>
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
      <button className="secondary" disabled={busy} onClick={() => onRetry(null)}>Change payment method</button>
    </div>
  );
}

function Steps({ current }) {
  const steps = ["Order placed", "Payment", "Paid"];
  return (
    <ol className="steps">
      {steps.map((step, index) => (
        <li key={step} className={index <= current ? "done" : ""} aria-current={index === current ? "step" : undefined}>
          {step}
        </li>
      ))}
    </ol>
  );
}

function Checkout() {
  const [items] = useState(() => loadOrderItems(orderId));
  const [order, setOrder] = useState(null);
  const [payment, setPayment] = useState(null);
  const [mode, setMode] = useState(initialMode);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(Boolean(returnPaymentId));
  const [refresh, setRefresh] = useState(0);
  const refreshStatus = useCallback(() => setRefresh((value) => value + 1), []);
  const onComplete = useCallback(() => {
    setChecking(true);
    refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const data = await getOrder(orderId, controller.signal);
        const current = returnPaymentId
          ? await getPayment(returnPaymentId, controller.signal)
          : data.payment;
        if (current && current.order_id !== orderId) throw new Error("This payment belongs to another order.");
        if (current?.ui_mode) setMode(current.ui_mode);
        setOrder(data);
        setPayment(current ?? null);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      }
    }
    load();
    return () => controller.abort();
  }, []);

  const pendingId = payment?.status === "PENDING" ? payment.id : null;
  useEffect(() => {
    if (!pendingId || busy) return;
    const controller = new AbortController();
    let timer;
    async function poll() {
      try {
        const current = await getPayment(pendingId, controller.signal);
        if (controller.signal.aborted) return;
        setPayment((previous) => previous?.id === pendingId ? { ...previous, ...current } : previous);
        if (current.status === "PENDING") timer = setTimeout(poll, 4000);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err.message);
        timer = setTimeout(poll, 15000);
      }
    }
    timer = setTimeout(poll, refresh ? 0 : 4000);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [pendingId, refresh, busy]);

  async function select(method) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (!method) {
        if (pendingId) await cancelPayment(pendingId);
        setPayment(null);
      } else {
        const request = { order_id: orderId, method };
        if (method === "STRIPE") request.ui_mode = mode;
        setPayment(await createPayment(request));
      }
      setChecking(false);
      if (returnPaymentId) history.replaceState(null, "", "?order_id=" + encodeURIComponent(orderId));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!order && error && !sessionStorage.getItem("access_token")) return <Login error={error}/>;
  if (!order) {
    return (
      <section className="entry">
        {error ? (
          <>
            <h1>Unable to open checkout</h1>
            <p role="alert">{error}</p>
            <a href="/checkout/">Enter another order ID</a>
          </>
        ) : <p role="status">Loading your order…</p>}
      </section>
    );
  }
  return (
    <>
    <Steps current={payment?.status === "PAID" ? 2 : 1} />
    <div className="checkout">
      <aside>
        <div className="summary">
          <h2>Order summary</h2>
          {items.map((item) => (
            <div className="cart-item" key={item.id}>
              <ProductPhoto product={item} className="thumb" />
              <div className="cart-text">
                <strong>{item.name}</strong>
                <span>{item.quantity} × {money({ amount: item.price, currency: item.currency })}</span>
              </div>
            </div>
          ))}
          <div className="line"><span>Order ID</span><strong>{order.order_id}</strong></div>
          <div className="line total"><span>Total</span><strong>{money(order)}</strong></div>
        </div>
      </aside>
      <section className="payment">
        {!payment ? (
          <MethodPicker mode={mode} setMode={setMode} onSelect={select} busy={busy}
            stripeAvailable={Boolean(order.publishable_key)} />
        ) : payment.status !== "PENDING" ? (
          <Result payment={payment} onRetry={select} busy={busy} />
        ) : payment.method === "BAKONG" ? (
          <>
            <h1>Pay with Bakong KHQR</h1>
            <BakongPayment key={payment.id} payment={payment} onExpiry={refreshStatus} />
          </>
        ) : checking ? (
          <>
            <h1>Confirming your payment</h1>
            <p role="status">Waiting for Stripe to confirm your payment.</p>
          </>
        ) : (
          <>
            <h1>Pay with Stripe</h1>
            {payment.client_secret ? (
              <StripePayment key={payment.id} payment={payment} publishableKey={order.publishable_key}
                onBusy={setBusy} onComplete={onComplete} />
            ) : (
              <button className="primary" disabled={busy} onClick={() => select("STRIPE")}>
                Resume Stripe checkout
              </button>
            )}
            <button className="secondary" disabled={busy} onClick={() => select(null)}>
              Cancel and change payment method
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {busy && <p role="status">Please wait…</p>}
      </section>
    </div>
    </>
  );
}

function App() {
  const signedIn = Boolean(sessionStorage.getItem("access_token"));
  const demo = orderId?.startsWith("demo-order");
  const signingIn = params.has("code") || params.has("error");
  return (
    <main>
      <header>
        <a className="brand" href="/checkout/"><span className="logo" aria-hidden="true">I</span>ISTAD</a>
        <span className="title">{orderId ? "Checkout" : "Store"}</span>
        {orderId && <a className="store-link" href="/checkout/">Back to store</a>}
        {signedIn ? <ProfileMenu /> : !signingIn && (
          <button className="quiet sign-in" onClick={() => login().catch(() => location.assign("/checkout/"))}>Sign in</button>
        )}
      </header>
      {signingIn ? <SignInReturn/> : !orderId ? <Shop/> : signedIn || demo ? <Checkout/> : <Login/>}
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
