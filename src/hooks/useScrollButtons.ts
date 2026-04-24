import { useEffect, useState } from "react";

export function useScrollButtons(
  scrollElement: HTMLElement | null,
  availableHeight: number,
  totalCount: number,
) {
  const [isUpVisible, setIsUpVisible] = useState(false);
  const [isDownVisible, setIsDownVisible] = useState(true);

  useEffect(() => {
    if (!scrollElement) return;

    const toggleVisibility = () => {
      setIsUpVisible(scrollElement.scrollTop > availableHeight);
      const atBottom =
        scrollElement.scrollHeight -
          scrollElement.scrollTop -
          scrollElement.clientHeight <
        50;
      setIsDownVisible(!atBottom);
    };

    scrollElement.addEventListener("scroll", toggleVisibility, {
      passive: true,
    });
    return () => {
      scrollElement.removeEventListener("scroll", toggleVisibility);
    };
  }, [scrollElement, availableHeight]);

  const showUp = isUpVisible;
  const showDown = isDownVisible && totalCount > 5;

  return { showUp, showDown };
}
