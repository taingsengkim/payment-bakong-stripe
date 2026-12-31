import { Link } from "react-router";
import { money } from "../lib/format";
import AddToCartButton from "./AddToCartButton";
import PhotoControls from "./PhotoControls";
import ProductPhoto from "./ProductPhoto";

export default function ProductCard({ product, isAdmin }) {
  return (
    <article className="card">
      <Link className="card-open" to={"/products/" + product.id}>
        <ProductPhoto product={product} />
        <strong>{product.name}</strong>
        <span className="price">{money(product.price, product.currency)}</span>
      </Link>
      <AddToCartButton productId={product.id} />
      {isAdmin && <PhotoControls product={product} compact />}
    </article>
  );
}
