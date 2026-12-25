// Hash routing: works on any static host (no server rewrites), and stream overlay URLs are plain links.
import { useEffect, useState } from "react";
export function useRoute(): string[] {
  const read = () => location.hash.replace(/^#\/?/, "").split("?")[0].split("/").filter(Boolean);
  const [r, set] = useState(read);
  useEffect(() => { const f = () => set(read()); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  return r;
}
export const go = (path: string) => { location.hash = `#/${path.replace(/^\//, "")}`; };
