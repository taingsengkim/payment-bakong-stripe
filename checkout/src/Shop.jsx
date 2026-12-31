import React, {useEffect, useState} from "react";
import {money, shopRequest} from "./api";
import {loadCart, saveCart, saveOrderItems} from "./cart";
import {PhotoControls, ProductPhoto} from "./ProductPhoto";
import AddProduct from "./AddProduct";
import {displayName} from "./ProfileMenu";

const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");

export async function login() {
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
    <h1>Sign in to continue</h1>
    <p>Use your ISTAD account to place an order and pay.</p>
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
  const [ready,setReady] = useState(false);
  const [signedIn,setSignedIn] = useState(() => Boolean(sessionStorage.getItem("access_token")));
  const [cart,setCart] = useState(loadCart);
  const [detailId,setDetailId] = useState(null);
  const [adding,setAdding] = useState(false);
  const [notice,setNotice] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    shopRequest("/products").then(items => {
      setProducts(items);
      setReady(true);
    }).catch(e => setError(e.message));
    if (signedIn) shopRequest("/me").then(setProfile).catch(e => {
      // An expired session continues as a guest. The cart is kept.
      const active = Boolean(sessionStorage.getItem("access_token"));
      setSignedIn(active);
      setError(active ? e.message : "Your session ended. Sign in again to place an order.");
    });
  }, []);
  useEffect(() => saveCart(cart), [cart]);
  const items = products.filter(p => cart[p.id]);
  const count = items.reduce((sum,p) => sum + cart[p.id],0);
  const total = items.reduce((sum,p) => sum + Number(p.price)*cart[p.id],0);
  const detail = products.find(p => p.id === detailId);
  function change(id,delta) {
    setCart(old => ({...old, [id]:Math.min(99,Math.max(0,(old[id] || 0)+delta))}));
  }
  function setPhoto(id,imageUrl) {
    setProducts(old => old.map(p => p.id === id ? {...p,imageUrl} : p));
  }
  function created(product,photoError) {
    setProducts(old => [...old,product].sort((a,b) => a.name.localeCompare(b.name)));
    setAdding(false);
    setNotice(product.name + " was added.");
    setError(photoError ? "The product was added, but its photo was not: " + photoError : "");
  }
  async function view(id) {
    setError("");
    setNotice("");
    try {
      const fresh = await shopRequest("/products/"+id);
      setProducts(old => old.map(p => p.id === id ? fresh : p));
      setDetailId(id);
      scrollTo({top:0});
    } catch(e) {setError(e.message);}
  }
  async function place() {
    setBusy(true);
    setError("");
    try {
      if (!signedIn) return await login();
      const order = await shopRequest("/orders", {method:"POST",body:{
        items:items.map(p=>({productId:p.id,quantity:cart[p.id]}))
      }});
      saveOrderItems(order.id, items.map(p=>({...p,quantity:cart[p.id]})));
      saveCart({});
      location.assign("/checkout/?order_id="+encodeURIComponent(order.id));
    } catch(e) {
      setError(e.message);
      setSignedIn(Boolean(sessionStorage.getItem("access_token")));
      setBusy(false);
    }
  }
  if (!ready && error) {
    return <section className="entry">
      <h1>Store unavailable</h1>
      <p role="alert">{error}</p>
      <button className="primary" onClick={() => location.reload()}>Retry</button>
    </section>;
  }
  if (!ready) return <p role="status">Loading the store…</p>;
  const controls = (p,compact) => profile?.productAdmin &&
    <PhotoControls product={p} compact={compact} onChange={setPhoto} onError={setError}/>;
  const add = p => <button className="primary" onClick={()=>change(p.id,1)} disabled={busy || cart[p.id]===99}>
    {cart[p.id] ? `Add another (${cart[p.id]})` : "Add to cart"}
  </button>;
  return <div className="store">
    <section className="catalog">
      {detail ? <>
        <button className="back" onClick={()=>setDetailId(null)}>← All products</button>
        <article className="detail">
          <div>
            <ProductPhoto product={detail}/>
            {controls(detail)}
          </div>
          <div className="detail-text">
            <h1>{detail.name}</h1>
            <p className="price">{money({amount:detail.price,currency:detail.currency})}</p>
            {add(detail)}
            <p className="muted">Pay with Bakong KHQR or card at checkout.</p>
            <p className="reference">Product ID {detail.id}</p>
          </div>
        </article>
      </> : <>
        <div className="catalog-head">
          <div>
            <h1>Products</h1>
            <p className="profile">{profile ? "Signed in as " + displayName(profile) : signedIn ? "Loading your profile…" : "Browse freely. Sign in when you are ready to order."}</p>
          </div>
          {profile?.productAdmin && !adding &&
            <button className="quiet" onClick={()=>{setAdding(true);setNotice("");}}>Add product</button>}
        </div>
        {adding && <AddProduct onCreated={created} onClose={()=>setAdding(false)}/>}
        {notice && <p className="notice" role="status">{notice}</p>}
        {!products.length && <p className="muted">No products are available yet.</p>}
        <div className="grid">
          {products.map(p=><article className="card" key={p.id}>
            <button className="card-open" onClick={()=>view(p.id)} aria-label={"View "+p.name}>
              <ProductPhoto product={p}/>
              <strong>{p.name}</strong>
              <span className="price">{money({amount:p.price,currency:p.currency})}</span>
            </button>
            {add(p)}
            {controls(p,true)}
          </article>)}
        </div>
      </>}
      {error && <p role="alert">{error}</p>}
    </section>
    <aside className="basket" id="cart">
      <h2>Your cart{count > 0 && <span className="count">{count}</span>}</h2>
      {!items.length && <p className="muted">Your cart is empty. Add a product to place an order.</p>}
      {items.map(p=><div key={p.id} className="cart-item">
        <ProductPhoto product={p} className="thumb"/>
        <div className="cart-text">
          <strong>{p.name}</strong>
          <span>{money({amount:p.price*cart[p.id],currency:p.currency})}</span>
        </div>
        <div className="quantity">
          <button disabled={busy} aria-label={"Remove one "+p.name} onClick={()=>change(p.id,-1)}>−</button>
          <span>{cart[p.id]}</span>
          <button disabled={busy || cart[p.id]===99} aria-label={"Add one "+p.name} onClick={()=>change(p.id,1)}>+</button>
        </div>
      </div>)}
      {items.length > 0 && <>
        <div className="line total"><span>Total</span><strong>{money({amount:total,currency:"USD"})}</strong></div>
        <button className="primary" disabled={busy} onClick={place}>{!signedIn ? "Sign in to place order" : busy ? "Placing order…" : "Place order"}</button>
        {!signedIn && <p className="muted">Your cart is kept while you sign in.</p>}
      </>}
    </aside>
    {items.length > 0 && <a className="cart-bar" href="#cart">
      <span>View cart ({count})</span><strong>{money({amount:total,currency:"USD"})}</strong>
    </a>}
  </div>;
}
