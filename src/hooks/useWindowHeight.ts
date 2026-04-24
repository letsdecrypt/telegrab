import { useEffect, useState } from "react";
import { debounce } from "es-toolkit";

export default function useWindowHeight() {
  const [windowHeight, setWindowHeight] = useState(() => window.innerHeight);

  useEffect(() => {
    const handleResize = debounce(
      () => setWindowHeight(window.innerHeight),
      150,
    );
    window.addEventListener("resize", handleResize);
    return () => {
      handleResize.cancel();
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return windowHeight;
}
