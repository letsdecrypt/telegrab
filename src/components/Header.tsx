import clsx from "clsx";
import type { PropsWithChildren } from "react";

function Header(props: PropsWithChildren) {
  return (
    <header
      className={clsx(
        "fixed top-0 left-0 right-0 h-12",
        "bg-white px-4 md:px-6",
        "flex items-center justify-between",
        "shadow-sm z-50 overflow-hidden",
      )}
    >
      <h1 className="font-bold text-lg">Tele Grab</h1>
      {props.children}
    </header>
  );
}
export default Header;
