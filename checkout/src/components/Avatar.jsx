import { useState } from "react";

const initials = (name) => name.split(/\s+/).slice(0, 2).map((word) => [...word][0]).join("").toUpperCase();

/** The picture from the ISTAD account, or initials when there is none or it does not load. */
export default function Avatar({ name, url, large = false }) {
  const [failedUrl, setFailedUrl] = useState(null);
  return (
    <span className={large ? "avatar large" : "avatar"} aria-hidden="true">
      {url && url !== failedUrl
        ? <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailedUrl(url)} />
        : initials(name)}
    </span>
  );
}
