import { useState } from "react";
import AddProductForm from "../components/AddProductForm";
import ProductCard from "../components/ProductCard";
import { useProducts } from "../hooks/useProducts";
import { useProfile } from "../hooks/useProfile";
import { displayName } from "../lib/format";

export default function StorePage() {
  const { data: products } = useProducts();
  const { signedIn, profile, isAdmin, error } = useProfile();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(null);

  let greeting = "Browse freely. Sign in when you are ready to order.";
  if (profile) greeting = "Signed in as " + displayName(profile);
  else if (signedIn && !error) greeting = "Loading your profile…";

  return (
    <>
      <title>ISTAD Store</title>
      <div className="catalog-head">
        <div>
          <h1>Products</h1>
          <p className="profile">{greeting}</p>
        </div>
        {isAdmin && !adding && (
          <button className="quiet" onClick={() => { setAdding(true); setAdded(null); }}>Add product</button>
        )}
      </div>
      {error && <p role="alert">{error.message}</p>}
      {isAdmin && adding && (
        <AddProductForm onClose={() => setAdding(false)}
          onAdded={(result) => { setAdding(false); setAdded(result); }} />
      )}
      {added && <p className="notice" role="status">{added.product.name} was added.</p>}
      {added?.photoError && <p role="alert">Its photo was not saved: {added.photoError}</p>}
      {!products.length && <p className="muted">No products are available yet.</p>}
      <div className="grid">
        {products.map((product) => <ProductCard key={product.id} product={product} isAdmin={isAdmin} />)}
      </div>
    </>
  );
}
