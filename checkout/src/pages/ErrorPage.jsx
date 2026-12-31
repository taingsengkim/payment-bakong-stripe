import { isRouteErrorResponse, useRouteError } from "react-router";

export function NotFoundPage() {
  return (
    <section className="entry">
      <title>Page not found · ISTAD Store</title>
      <h1>Page not found</h1>
      <p>This page does not exist or has moved.</p>
      <a className="button-link" href={import.meta.env.BASE_URL}>Go to the store</a>
    </section>
  );
}

export default function ErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <main><NotFoundPage /></main>;
  return (
    <main>
      <section className="entry">
        <title>Something went wrong · ISTAD Store</title>
        <h1>Something went wrong</h1>
        <p>Reload the page. If it happens again, go back to the store.</p>
        <a className="button-link" href={import.meta.env.BASE_URL}>Go to the store</a>
      </section>
    </main>
  );
}
