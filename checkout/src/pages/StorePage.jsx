import { Plus, Search } from "lucide-react";
import { useState } from "react";
import AddProductForm from "../components/AddProductForm";
import FeaturedProduct from "../components/FeaturedProduct";
import Modal from "../components/Modal";
import ProductCard from "../components/ProductCard";
import { useProducts } from "../hooks/useProducts";
import { useProfile } from "../hooks/useProfile";
import { useText } from "../lib/i18n";
import ErrorMessage from "../components/ErrorMessage";

const priciest = (products) =>
  products.filter((product) => product.imageUrl).sort((a, b) => b.price - a.price)[0];

export default function StorePage() {
  const t = useText();
  const { data: products } = useProducts();
  const { isAdmin, error } = useProfile();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(null);
  const query = search.trim().toLowerCase();
  const matches = products.filter((product) => product.name.toLowerCase().includes(query));
  const featured = priciest(products);

  return (
    <>
      <title>{t.store}</title>
      {featured && !query && <FeaturedProduct product={featured} />}
      <div className="toolbar">
        <h2>{t.allProducts}</h2>
        <label className="search">
          <Search aria-hidden="true" />
          <input type="search" placeholder={t.search} aria-label={t.search} value={search}
            onChange={(event) => setSearch(event.target.value)} />
        </label>
        {isAdmin && (
          <button className="outline" onClick={() => { setAdding(true); setAdded(null); }}>
            <Plus aria-hidden="true" />{t.addProduct}
          </button>
        )}
      </div>
      {error && <ErrorMessage>{error.message}</ErrorMessage>}
      {added && <p className="notice" role="status">{t.added(added.product.name)}</p>}
      {added?.photoError && <><p role="alert">{t.photoNotSaved}</p><ErrorMessage>{added.photoError}</ErrorMessage></>}
      {!matches.length && (
        <p className="no-match">{query ? t.noMatch(search.trim()) : t.noProducts}</p>
      )}
      <div className="grid">
        {matches.map((product) => <ProductCard key={product.id} product={product} isAdmin={isAdmin} />)}
      </div>
      <Modal open={isAdmin && adding} onClose={() => setAdding(false)} label={t.addProductTitle} className="center">
        <AddProductForm onClose={() => setAdding(false)}
          onAdded={(result) => { setAdding(false); setAdded(result); }} />
      </Modal>
    </>
  );
}
