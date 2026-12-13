import { useState, useEffect } from "react";

/**
 * Returns true after the component mounts on the client.
 * Use to guard browser-only rendering during SSR.
 */
export function useClientOnly() {
  const [isClient, setIsClient] = useState(false);
  useEffect(() => {
    setIsClient(true);
  }, []);
  return isClient;
}
