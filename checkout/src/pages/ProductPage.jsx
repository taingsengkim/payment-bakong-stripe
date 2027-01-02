import { ArrowLeft, CreditCard, QrCode } from "lucide-react";
import { Link, useParams } from "react-router";
import AddToCartButton from "../components/AddToCartButton";
import ProductControls from "../components/ProductControls";
import ProductPhoto from "../components/ProductPhoto";
import { useCart } from "../context/CartContext";
import { useCartDrawer } from "../hooks/useCartDrawer";
import { useProduct } from "../hooks/useProducts";
import { useProfile } from "../hooks/useProfile";
import { money } from "../lib/format";
import { useText } from "../lib/i18n";
import ErrorMessage from "../components/ErrorMessage";

export default function ProductPage() {
  const t = useText();
  const { productId } = useParams();
  const { data: product, error, isPending } = useProduct(productId);
  const { isAdmin } = useProfile();
  const { quantities } = useCart();
  const { show } = useCartDrawer();

  return (
    <>
      <Link className="nav-link back" to="/"><ArrowLeft aria-hidden="true" />{t.allProducts}</Link>
      {isPending && <p role="status">{t.loadingProduct}</p>}
      {!product && error && (
        [404, 422].includes(error.status) ? <p role="alert">{t.productNotFound}</p> : <ErrorMessage>{error.message}</ErrorMessage>
      )}
      {product && (
        <article className="detail">
          <title>{product.name + " · " + t.store}</title>
          <div className="detail-photo"><ProductPhoto product={product} /></div>
          <div className="detail-text">
            <h1>{product.name}</h1>
            <p className="price">{money(product.price, product.currency)}</p>
            <div className="buy">
              <AddToCartButton product={product} className="primary" />
              {quantities[product.id] > 0 && <button className="primary" onClick={show}>{t.viewCart}</button>}
            </div>
            <ul className="pay-with">
              <li><QrCode aria-hidden="true" />{t.payBakong}</li>
              <li><CreditCard aria-hidden="true" />{t.payStripe}</li>
            </ul>
            {isAdmin && <ProductControls product={product} />}
          </div>
        </article>
      )}
    </>
  );
}
