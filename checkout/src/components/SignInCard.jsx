import SignInButton from "./SignInButton";
import { useText } from "../lib/i18n";
import ErrorMessage from "./ErrorMessage";

export default function SignInCard({ error }) {
  const t = useText();
  return (
    <section className="entry">
      <title>{t.signIn + " · " + t.store}</title>
      <h1>{t.signInTitle}</h1>
      <p>{t.signInText}</p>
      <SignInButton>{t.signInWith}</SignInButton>
      {error && <ErrorMessage>{error}</ErrorMessage>}
    </section>
  );
}
