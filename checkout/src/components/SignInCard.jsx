import SignInButton from "./SignInButton";

export default function SignInCard({ error }) {
  return (
    <section className="entry">
      <title>Sign in · ISTAD Store</title>
      <h1>Sign in to continue</h1>
      <p>Use your ISTAD account to place an order and pay.</p>
      <SignInButton>Sign in with ISTAD</SignInButton>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
