import { useText } from "../lib/i18n";

const logo = (file) => import.meta.env.BASE_URL + "images/logos/" + file;

export default function MethodPicker({ mode, setMode, onSelect, stripeAvailable, busy }) {
  const t = useText();
  return (
    <>
      <h1>{t.choosePay}</h1>
      <div className="methods">
        <button className="method" disabled={busy} onClick={() => onSelect("BAKONG")}>
          <span className="mark"><img src={logo("bakong.png")} alt="" /></span>
          <span><strong>Bakong KHQR</strong><small>{t.bakongText}</small></span>
          <span className="arrow" aria-hidden="true">›</span>
        </button>
        <button className="method" disabled={busy || !stripeAvailable} onClick={() => onSelect("STRIPE")}>
          <span className="mark"><img src={logo("stripe.svg")} alt="" /></span>
          <span><strong>Stripe</strong><small>{t.stripeText}</small></span>
          <span className="arrow" aria-hidden="true">›</span>
        </button>
      </div>
      {stripeAvailable ? (
        <div className="mode">
          <label htmlFor="mode">{t.stripeCheckout}</label>
          <select id="mode" value={mode} onChange={(event) => setMode(event.target.value)} disabled={busy}>
            {Object.entries(t.modes).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
          </select>
        </div>
      ) : <p className="muted">{t.stripeOff}</p>}
    </>
  );
}
