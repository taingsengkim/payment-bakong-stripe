import { useText } from "../lib/i18n";

/** Shows an error in the chosen language. Unlisted messages keep their English detail. */
export default function ErrorMessage({ children }) {
  const { errors, unknownError } = useText();
  if (errors[children] || !unknownError) return <p role="alert">{errors[children] ?? children}</p>;
  return <p role="alert">{unknownError} <span lang="en">({children})</span></p>;
}
