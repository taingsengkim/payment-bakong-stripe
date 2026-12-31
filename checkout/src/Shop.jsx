import React, {useEffect, useState} from "react";
import {money, shopRequest} from "./api";

const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");

async function login() {
  const {issuer} = await shopRequest("/config");
  const verifier = encode(crypto.getRandomValues(new Uint8Array(48)));
  const state = crypto.randomUUID();
  const challenge = encode(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  sessionStorage.setItem("pkce", JSON.stringify({state, verifier, destination: location.search}));
  const params = new URLSearchParams({
    client_id: "checkout-web", response_type: "code", scope: "openid profile payments",
    redirect_uri: location.origin + "/checkout/", code_challenge_method: "S256", code_challenge: challenge, state,
  });
  location.assign(issuer + "/oauth2/authorize?" + params);
}

export function Login({error}) {
  const [problem,setProblem] = useState("");
  return <section className="entry">
    <h1>Sign in to shop</h1>
    <p>Use your ISTAD account to view products and place an order.</p>
    <button className="primary" onClick={() => login().catch(e => setProblem(e.message))}>Sign in with ISTAD</button>
    {(error || problem) && <p role="alert">{error || problem}</p>}
  </section>;
}

export function SignInReturn() {
  const [error,setError] = useState("");
  useEffect(() => {
    async function exchange() {
      const params = new URLSearchParams(location.search);
      const saved = JSON.parse(sessionStorage.getItem("pkce") || "null");
      sessionStorage.removeItem("pkce");
      if (!saved || saved.state !== params.get("state") || !params.get("code")) throw new Error("Sign-in expired. Try again.");
      const data = await shopRequest("/login", {method:"POST",body:{code:params.get("code"),verifier:saved.verifier,redirect_uri:location.origin+"/checkout/"}});
      sessionStorage.setItem("access_token",data.access_token);
      location.replace("/checkout/" + saved.destination);
    }
    exchange().catch(e => {history.replaceState(null,"","/checkout/");setError(e.message);});
  }, []);
  return error ? <Login error={error}/> : <p role="status">Signing in…</p>;
}

export default function Shop() {
  const [products,setProducts] = useState([]);
  const [profile,setProfile] = useState(null);
  const [cart,setCart] = useState({});
  const [detail,setDetail] = useState(null);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    Promise.all([shopRequest("/products"), shopRequest("/me")]).then(([items,user]) => {
      setProducts(items);
      setProfile(user);
    }).catch(e => setError(e.message));
  }, []);
  const items = products.filter(p => cart[p.id]);
  const total = items.reduce((sum,p) => sum + Number(p.price)*cart[p.id],0);
  function change(id,delta) {
    setCart(old => ({...old, [id]:Math.min(99,Math.max(0,(old[id] || 0)+delta))}));
  }
  async function view(id) {
    try {setDetail(await shopRequest("/products/"+id));} catch(e) {setError(e.message);}
  }
  async function place() {
    setBusy(true);
    setError("");
    try {
      const order = await shopRequest("/orders", {method:"POST",body:{
        items:items.map(p=>({productId:p.id,quantity:cart[p.id]}))
      }});
      location.assign("/checkout/?order_id="+encodeURIComponent(order.id));
    } catch(e) {setError(e.message);setBusy(false);}
  }
  if (!profile && error) {
    if (!sessionStorage.getItem("access_token")) return <Login error={error}/>;
    return <section className="entry">
      <h1>Store unavailable</h1>
      <p role="alert">{error}</p>
      <button className="primary" onClick={() => location.reload()}>Retry</button>
    </section>;
  }
  if (!profile) return <p role="status">Loading your profile…</p>;
  return <div className="store">
    <section className="catalog">
      <p className="profile">{profile.givenName} {profile.familyName} · {profile.username}</p>
      <h1>{detail ? "Product details" : "Products"}</h1>
      {detail && <button className="back" onClick={()=>setDetail(null)}>← All products</button>}
      {(detail ? [detail] : products).map(p=><article className="product" key={p.id}>
        <div><strong>{p.name}</strong><p>{money(p)}</p>
          {detail ? <small>Product ID {p.id}</small> :
            <button className="back" onClick={()=>view(p.id)}>View details</button>}
        </div>
        <button onClick={()=>change(p.id,1)} disabled={busy || cart[p.id]===99}>Add to cart</button>
      </article>)}
      {error && <p role="alert">{error}</p>}
    </section>
    <aside className="basket">
      <h1>Cart</h1>
      {!items.length && <p>Choose a product to get started.</p>}
      {items.map(p=><div key={p.id} className="cart-item">
        <strong>{p.name}</strong>
        <div className="line">
          <div className="quantity">
            <button disabled={busy} aria-label={"Remove one "+p.name} onClick={()=>change(p.id,-1)}>−</button>
            {cart[p.id]}
            <button disabled={busy || cart[p.id]===99} aria-label={"Add one "+p.name} onClick={()=>change(p.id,1)}>+</button>
          </div>
          <strong>{money({amount:p.price*cart[p.id],currency:p.currency})}</strong>
        </div>
      </div>)}
      <div className="line total"><span>Total</span><strong>{money({amount:total,currency:"USD"})}</strong></div>
      <button className="primary" disabled={busy || !items.length} onClick={place}>{busy ? "Placing order…" : "Place order"}</button>
    </aside>
  </div>;
}
