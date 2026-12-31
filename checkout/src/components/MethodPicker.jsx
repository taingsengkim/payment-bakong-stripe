import { STRIPE_MODES } from "../lib/stripeModes";

export default function MethodPicker({ mode, setMode, onSelect, stripeAvailable, busy }) {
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
            {Object.entries(STRIPE_MODES).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
          </select>
        </div>
      ) : <p className="muted">Stripe is unavailable until the server is configured with test keys.</p>}
    </>
  );
}
