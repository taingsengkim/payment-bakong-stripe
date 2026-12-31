import { useState } from "react";
import { useLocation } from "react-router";
import { signIn } from "../lib/auth";
import ErrorMessage from "./ErrorMessage";

export default function SignInButton({ className = "primary", destination, children }) {
  const { pathname, search } = useLocation();
  const [error, setError] = useState("");
  const target = destination ?? (pathname === "/sign-in" ? "/" : pathname + search);

  function start() {
    setError("");
    signIn(target).catch((err) => setError(err.message));
  }

  return (
    <>
      <button className={className} onClick={start}>{children}</button>
      {error && <ErrorMessage>{error}</ErrorMessage>}
    </>
  );
}
