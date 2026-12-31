import { isRouteErrorResponse, useRouteError } from "react-router";
import { useText } from "../lib/i18n";

export function NotFoundPage() {
  const t = useText();
  return (
    <section className="entry">
      <title>{t.notFoundTitle + " · " + t.store}</title>
      <h1>{t.notFoundTitle}</h1>
      <p>{t.notFoundText}</p>
      <a className="button" href={import.meta.env.BASE_URL}>{t.goToStore}</a>
    </section>
  );
}

export default function ErrorPage() {
  const t = useText();
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <main><NotFoundPage /></main>;
  return (
    <main>
      <section className="entry">
        <title>{t.errorTitle + " · " + t.store}</title>
        <h1>{t.errorTitle}</h1>
        <p>{t.errorText}</p>
        <a className="button" href={import.meta.env.BASE_URL}>{t.goToStore}</a>
      </section>
    </main>
  );
}
