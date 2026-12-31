import { useEffect, useState } from "react";
import { getQrImage } from "../lib/api";
import { money } from "../lib/format";

function KhqrCard({ payment, children }) {
  const riel = payment.currency === "KHR";
  const digits = riel ? 0 : 2;
  const amount = Number(payment.amount).toLocaleString("en-US", {
    minimumFractionDigits: digits, maximumFractionDigits: digits,
  });
  return (
    <div className="khqr-card">
      <div className="khqr-head">
        <svg viewBox="0 0 92 22" role="img" aria-label="KHQR">
          <path d="M3 2v18M17 2 4 11l13 9M27 2v18M41 2v18M27 11h14M65 14V2H51v18h9M75 20V2h14v10H79M83 12l6 8" />
          <path className="dot" d="M55.5 8.5h5v5h-5zM63 18h4v4h-4z" />
        </svg>
      </div>
      <div className="khqr-info">
        <p className="khqr-name">{payment.merchant_name}</p>
        <p className="khqr-amount"><strong>{amount}</strong> {payment.currency}</p>
      </div>
      <div className="khqr-code">
        {children}
      </div>
    </div>
  );
}

export default function BakongPayment({ payment, onExpiry }) {
  const [now, setNow] = useState(Date.now);
  const [imageError, setImageError] = useState(false);
  const [image,setImage] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl;
    if (!imageError) getQrImage(payment.id, controller.signal).then((blob) => {
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob);
      setImage(objectUrl);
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
      <p>Scan with Bakong or your bank app to pay <strong>{money(payment.amount, payment.currency)}</strong>.</p>
      {imageError ? (
        <button onClick={() => setImageError(false)}>Reload QR image</button>
      ) : (
        <KhqrCard payment={payment}>
          {image && (
            <>
              <img src={image} alt="Bakong KHQR for this order" onError={() => setImageError(true)} />
              <span className="khqr-badge" aria-hidden="true">{payment.currency === "KHR" ? "៛" : "$"}</span>
            </>
          )}
        </KhqrCard>
      )}
      <div className="timer">
        <span>Expires in</span>
        <strong>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</strong>
      </div>
      <p className="muted">This page updates when your payment arrives. To pay another way, wait for this QR to expire.</p>
    </div>
  );
}
