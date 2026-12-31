import { Link, useParams } from "react-router";
import AddToCartButton from "../components/AddToCartButton";
import PhotoControls from "../components/PhotoControls";
import ProductPhoto from "../components/ProductPhoto";
import { useProduct } from "../hooks/useProducts";
import { useProfile } from "../hooks/useProfile";
import { money } from "../lib/format";

export default function ProductPage() {
  const { productId } = useParams();
  const { data: product, error, isPending } = useProduct(productId);
  const { isAdmin } = useProfile();

  return (
    <>
      <Link className="back" to="/">← All products</Link>
      {isPending && <p role="status">Loading the product…</p>}
      {!product && error && (
        <p role="alert">{[404, 422].includes(error.status) ? "This product was not found." : error.message}</p>
      )}
      {product && (
        <article className="detail">
          <title>{product.name + " · ISTAD Store"}</title>
          <div>
            <ProductPhoto product={product} />
            {isAdmin && <PhotoControls product={product} />}
          </div>
          <div className="detail-text">
            <h1>{product.name}</h1>
            <p className="price">{money(product.price, product.currency)}</p>
            <AddToCartButton productId={product.id} />
            <p className="muted">Pay with Bakong KHQR or card at checkout.</p>
            <p className="reference">Product ID {product.id}</p>
          </div>
        </article>
      )}
    </>
  );
}
