import { useEffect, useState } from "react";
import { getQrImage } from "../lib/api";
import { money } from "../lib/format";
import { useText } from "../lib/i18n";

function KhqrCard({ payment, children }) {
  const riel = payment.currency === "KHR";
  const digits = riel ? 0 : 2;
  const amount = Number(payment.amount).toLocaleString("en-US", {
    minimumFractionDigits: digits, maximumFractionDigits: digits,
  });
  return (
    <div className="khqr-card">
      <div className="khqr-head">
        <img src={import.meta.env.BASE_URL + "images/logos/khqr.svg"} alt="KHQR" />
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
  const t = useText();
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

  if (!seconds) return <p role="status">{t.qrExpiredChecking}</p>;
  return (
    <div className="qr">
      <p>{t.scanToPay[0]}<strong>{money(payment.amount, payment.currency)}</strong>{t.scanToPay[1]}</p>
      {imageError ? (
        <button className="outline" onClick={() => setImageError(false)}>{t.reloadQr}</button>
      ) : (
        <KhqrCard payment={payment}>
          {image && (
            <>
              <img src={image} alt={t.qrAlt} onError={() => setImageError(true)} />
              <span className="khqr-badge" aria-hidden="true">{payment.currency === "KHR" ? "៛" : "$"}</span>
            </>
          )}
        </KhqrCard>
      )}
      <div className="timer">
        <span>{t.expiresIn}</span>
        <strong>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</strong>
      </div>
      <p className="muted">{t.qrHelp}</p>
    </div>
  );
}
