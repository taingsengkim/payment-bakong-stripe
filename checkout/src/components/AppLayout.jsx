import { Link, Outlet, ScrollRestoration, useMatch } from "react-router";
import { useSignedIn } from "../lib/session";
import ProfileMenu from "./ProfileMenu";
import SignInButton from "./SignInButton";

export default function AppLayout() {
  const signedIn = useSignedIn();
  const checkout = useMatch("/orders/:orderId");
  return (
    <main>
      <header>
        <Link className="brand" to="/"><span className="logo" aria-hidden="true">I</span>ISTAD</Link>
        <span className="title">{checkout ? "Checkout" : "Store"}</span>
        {checkout && <Link className="store-link" to="/">Back to store</Link>}
        {signedIn ? <ProfileMenu /> : <SignInButton className="quiet sign-in">Sign in</SignInButton>}
      </header>
      <Outlet />
      <ScrollRestoration />
    </main>
  );
}
