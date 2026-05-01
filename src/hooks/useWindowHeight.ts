import { useEffect, useState } from "react";
import { debounce } from "es-toolkit";

const DEFAULT_HEIGHT = 800;

export default function useWindowHeight() {
  const [windowHeight, setWindowHeight] = useState(() =>
    typeof window !== "undefined" ? window.innerHeight : DEFAULT_HEIGHT,
  );

  useEffect(() => {
    setWindowHeight(window.innerHeight);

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
