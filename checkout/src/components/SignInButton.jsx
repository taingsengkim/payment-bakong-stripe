import { useState } from "react";
import { useLocation } from "react-router";
import { signIn } from "../lib/auth";

export default function SignInButton({ className = "primary", children }) {
  const { pathname, search } = useLocation();
  const [error, setError] = useState("");
  const destination = pathname === "/sign-in" ? "/" : pathname + search;

  function start() {
    setError("");
    signIn(destination).catch((err) => setError(err.message));
  }

  return (
    <>
      <button className={className} onClick={start}>{children}</button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
