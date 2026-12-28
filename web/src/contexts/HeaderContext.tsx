import { useCallback, useState, type ReactNode } from "react";
import { HeaderContext } from "./header";

export function HeaderProvider({ children }: { children: ReactNode }) {
  const [headerContent, setHeaderContent] = useState<ReactNode>(null);

  const setContent = useCallback((content: ReactNode) => {
    setHeaderContent(content);
  }, []);

  return (
    <HeaderContext.Provider
      value={{ headerContent, setHeaderContent: setContent }}
    >
      {children}
    </HeaderContext.Provider>
  );
}
