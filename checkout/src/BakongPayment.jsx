import React, { useEffect, useState } from "react";
import { money, loadQr } from "./api";

export default function BakongPayment({ payment, onExpiry }) {
  const [now, setNow] = useState(Date.now);
  const [imageError, setImageError] = useState(false);
  const [image,setImage] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl;
    if (!imageError) loadQr(payment.id, controller.signal).then(url => {
      objectUrl = url;
      if (controller.signal.aborted) URL.revokeObjectURL(url);
      else setImage(url);
    }).catch(() => {if (!controller.signal.aborted) setImageError(true);});
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [payment.id, imageError]);
  const seconds = Math.max(0, Math.ceil((payment.expires_ms - now) / 1000));
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!seconds) onExpiry();
  }, [seconds, onExpiry]);

  if (!seconds) return <p role="status">QR expired. Checking for a final payment…</p>;
  return (
    <div className="qr">
      <p>Scan with Bakong or your bank app to pay <strong>{money(payment)}</strong>.</p>
      {imageError ? (
        <button onClick={() => setImageError(false)}>Reload QR image</button>
      ) : (
        image && <img src={image} alt="Bakong KHQR for this order" onError={() => setImageError(true)} />
      )}
      <div className="timer">
        <span>Expires in</span>
        <strong>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</strong>
      </div>
      <p className="muted">Your payment status updates automatically.</p>
    </div>
  );
}
