import { useText } from "../lib/i18n";

export default function LoadingPage() {
  const t = useText();
  return <main className="wrap"><p role="status">{t.loading}</p></main>;
}
