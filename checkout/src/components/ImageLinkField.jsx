import { useState } from "react";
import { useText } from "../lib/i18n";

/** A link to an image on the web, or a path in this store, with a preview before saving. */
export default function ImageLinkField({ defaultValue = "", label, ...input }) {
  const t = useText();
  const [link, setLink] = useState(defaultValue);
  const [failed, setFailed] = useState("");
  const url = link.trim();
  const valid = /^(https?:\/\/\S+|\/[^/\s]\S*)$/.test(url);
  return (
    <div className="wide image-link">
      <label>{label}
        <input name="imageUrl" type="text" inputMode="url" maxLength={500} placeholder="https://…"
          pattern="\s*(https?:\/\/\S+|\/[^\/\s]\S*)\s*" title={t.imageLinkHelp} value={link}
          onChange={(event) => setLink(event.target.value)} {...input} />
      </label>
      {valid && (failed === url
        ? <p className="muted" role="status">{t.imageLinkFailed}</p>
        : <img src={url} alt={t.imagePreview} onError={() => setFailed(url)} />)}
    </div>
  );
}
