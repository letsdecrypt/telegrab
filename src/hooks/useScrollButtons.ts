import { useEffect, useState } from "react";

export function useScrollButtons(availableHeight: number, totalCount: number) {
  const [isUpVisible, setIsUpVisible] = useState(false);
  const [isDownVisible, setIsDownVisible] = useState(true);

  useEffect(() => {
    const toggleVisibility = () => {
      setIsUpVisible(window.scrollY > availableHeight);
      const atBottom =
        document.documentElement.scrollHeight -
          window.scrollY -
          window.innerHeight <
        50;
      setIsDownVisible(!atBottom);
    };

    toggleVisibility();
    window.addEventListener("scroll", toggleVisibility, {
      passive: true,
    });
    return () => {
      window.removeEventListener("scroll", toggleVisibility);
    };
  }, [availableHeight]);

  const showUp = isUpVisible;
  const showDown = isDownVisible && totalCount > 5;

  return { showUp, showDown };
}
