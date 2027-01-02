import { ArrowLeft, ShoppingBag } from "lucide-react";
import { Link, Outlet, ScrollRestoration, useMatch } from "react-router";
import { useCartItems } from "../hooks/useCartItems";
import { useCartDrawer } from "../hooks/useCartDrawer";
import { useSignedIn } from "../lib/session";
import CartDrawer from "./CartDrawer";
import LanguageSwitcher from "./LanguageSwitcher";
import ProfileMenu from "./ProfileMenu";
import SignInButton from "./SignInButton";
import ThemeToggle from "./ThemeToggle";
import { useText } from "../lib/i18n";

function CartButton() {
  const t = useText();
  const count = useCartItems().reduce((sum, item) => sum + item.quantity, 0);
  const { show } = useCartDrawer();
  return (
    <button className="outline cart-button" onClick={show} aria-label={t.openCart(count)}>
      <ShoppingBag aria-hidden="true" />
      <span className="cart-label">{t.cart}</span>
      {count > 0 && <span className="cart-count" key={count}>{count}</span>}
    </button>
  );
}

export default function AppLayout() {
  const t = useText();
  const signedIn = useSignedIn();
  const checkout = useMatch("/orders/:orderId");
  return (
    <>
      <header className="site-header">
        <div className="wrap">
          <Link className="brand" to="/" aria-label={checkout ? t.checkout : t.store}>
            <img src={import.meta.env.BASE_URL + "images/istad-seal.webp"} alt="" width="40" height="40" />
            <span>{checkout ? t.checkout : t.store}</span>
          </Link>
          <nav aria-label={t.accountNav}>
            {checkout ? <Link className="nav-link" to="/" aria-label={t.backToStore}><ArrowLeft aria-hidden="true" /><span>{t.backToStore}</span></Link> : <CartButton />}
            <LanguageSwitcher />
            <ThemeToggle />
            {signedIn ? <ProfileMenu /> : <SignInButton className="outline">{t.signIn}</SignInButton>}
          </nav>
        </div>
      </header>
      <main className="wrap"><Outlet /></main>
      <footer className="site-footer">
        <div className="wrap"><span>{t.payNote}</span><a href={import.meta.env.BASE_URL + "images/credits.txt"}>{t.photoCredits}</a></div>
      </footer>
      {!checkout && <CartDrawer />}
      <ScrollRestoration />
    </>
  );
}
