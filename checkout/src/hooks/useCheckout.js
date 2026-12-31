import { useCallback, useEffect, useState } from "react";
import { cancelPayment, createPayment, getOrder, getPayment } from "../lib/api";

const POLL_MS = 4000;
const RETRY_MS = 15_000;

/** Loads an order with its active payment and follows the payment until it is settled. */
export function useCheckout(orderId, { returnPaymentId, initialMode }) {
  // Only the first values matter. Stripe adds the payment ID once, when it sends the customer back.
  const [startPaymentId] = useState(returnPaymentId);
  const [order, setOrder] = useState(null);
  const [payment, setPayment] = useState(null);
  const [mode, setMode] = useState(initialMode);
  const [error, setError] = useState("");
  const [pollError, setPollError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(Boolean(returnPaymentId));
  const [refresh, setRefresh] = useState(0);

  const checkNow = useCallback(() => setRefresh((value) => value + 1), []);
  const onStripeComplete = useCallback(() => {
    setConfirming(true);
    checkNow();
  }, [checkNow]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const data = await getOrder(orderId, controller.signal);
        const current = startPaymentId ? await getPayment(startPaymentId, controller.signal) : data.payment;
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
  }, [orderId, startPaymentId]);

  const pendingId = payment?.status === "PENDING" ? payment.id : null;
  useEffect(() => {
    if (!pendingId || busy) return;
    const controller = new AbortController();
    let timer;
    async function poll() {
      try {
        const current = await getPayment(pendingId, controller.signal);
        if (controller.signal.aborted) return;
        setPollError("");
        // Keep client_secret, which only the create response contains.
        setPayment((previous) => (previous?.id === pendingId ? { ...previous, ...current } : previous));
        if (current.status === "PENDING") timer = setTimeout(poll, POLL_MS);
      } catch (err) {
        if (controller.signal.aborted) return;
        setPollError(err.message);
        timer = setTimeout(poll, RETRY_MS);
      }
    }
    timer = setTimeout(poll, refresh ? 0 : POLL_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [pendingId, refresh, busy]);

  async function run(action) {
    if (busy) return;
    setBusy(true);
    setError("");
    setPollError("");
    try {
      setPayment(await action());
      setConfirming(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const pay = (method) => run(() => createPayment({
    order_id: orderId, method, ...(method === "STRIPE" && { ui_mode: mode }),
  }));
  const changeMethod = () => run(async () => {
    if (pendingId) await cancelPayment(pendingId);
    return null;
  });

  return {
    order, payment, mode, setMode, error: error || pollError, busy, setBusy, confirming,
    pay, changeMethod, checkNow, onStripeComplete,
  };
}
