import { useState } from "react";

export default function ProductPhoto({ product, className = "" }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const url = product.imageUrl;
  if (url && url !== failedUrl) {
    return <img className={"photo " + className} src={url} alt={product.name} onError={() => setFailedUrl(url)} />;
  }
  return (
    <div className={"photo photo-empty " + className} aria-hidden="true">
      <svg viewBox="0 0 48 48"><path d="M8 15 24 6l16 9v18l-16 9-16-9zM8 15l16 9 16-9M24 24v18M16 10.5l16 9" /></svg>
    </div>
  );
}
