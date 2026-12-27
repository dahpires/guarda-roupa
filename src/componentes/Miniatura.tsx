import { useEffect, useState } from 'react';

export function Miniatura({ blob, alt }: { blob: Blob; alt: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const nova = URL.createObjectURL(blob);
    setUrl(nova);
    return () => URL.revokeObjectURL(nova);
  }, [blob]);
  return url ? <img src={url} alt={alt} /> : null;
}
