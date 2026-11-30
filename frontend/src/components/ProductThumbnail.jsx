import { useState } from "react";
import SfIcon from "./SfIcon";

export default function ProductThumbnail({ src, large = false }) {
  const [failedSrc, setFailedSrc] = useState(null);
  let url = null;
  try {
    const candidate = new URL(src);
    if (candidate.protocol === "https:" && !candidate.username && !candidate.password) url = candidate.href;
  } catch { /* Missing or unsupported image address. */ }
  return (
    <span className={"catalog-thumbnail" + (large ? " large" : "")} aria-hidden="true">
      {url && failedSrc !== url ? (
        <img key={url} src={url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"
          onError={() => setFailedSrc(url)} />
      ) : <SfIcon name="box" size={large ? 42 : 27}/>}
    </span>
  );
}
