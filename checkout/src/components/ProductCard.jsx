import { Link } from "react-router";
import { money } from "../lib/format";
import AddToCartButton from "./AddToCartButton";
import ProductControls from "./ProductControls";
import ProductPhoto from "./ProductPhoto";

export default function ProductCard({ product, isAdmin }) {
  return (
    <article className="card">
      <div className="card-photo">
        <Link to={"/products/" + product.id} tabIndex={-1} aria-hidden="true"><ProductPhoto product={product} /></Link>
        {isAdmin && <ProductControls product={product} compact />}
      </div>
      <div className="card-text">
      <Link className="card-name" to={"/products/" + product.id}>{product.name}</Link>
      <p className="price">{money(product.price, product.currency)}</p>
      <AddToCartButton product={product} />
      </div>
    </article>
  );
}
