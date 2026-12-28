import { memo, useCallback, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { fetchQuery } from "react-relay";
import { RelayEnvironment } from "@/relay/RelayEnvironment";
import type { HeaderRandomAlbumQuery as HeaderRandomAlbumQueryType } from "./__generated__/HeaderRandomAlbumQuery.graphql";
import { graphql } from "relay-runtime";
import { Button, Drawer } from "@animal-island/react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useHeader } from "@/contexts/HeaderContext";
import { Menu } from "@/lib/icons";
import { cn } from "@/lib/utils";

const HeaderRandomAlbumQuery = graphql`
  query HeaderRandomAlbumQuery {
    randomAlbum {
      id
    }
  }
`;

const NAV_LINKS = [
  { to: "/import", label: "Import" },
  { to: "/tasks", label: "Tasks" },
  { to: "/duplicates", label: "Duplicates" },
  { to: "/health", label: "Health" },
  { to: "/stats", label: "Stats" },
  { to: "/tags", label: "Tags" },
  { to: "/favorites", label: "Favorites" },
  { to: "/settings", label: "Settings" },
  { to: "/admin/albums", label: "Admin" },
] as const;

const linkClz =
  "text-sm text-muted-foreground hover:text-foreground px-2 py-1 rounded-md";
const linkActiveClz = "text-foreground font-medium";

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <>
      {NAV_LINKS.map((link) => (
        <Link
          key={link.to}
          to={link.to}
          className={cn(linkClz, onNavigate && "block py-2 text-base")}
          activeProps={{ className: cn(linkActiveClz, onNavigate && "py-2") }}
          onClick={onNavigate}
        >
          {link.label}
        </Link>
      ))}
      {onNavigate && (
        <Link
          to="/search"
          className={cn(linkClz, "block py-2 text-base")}
          activeProps={{ className: cn(linkActiveClz, "py-2") }}
          onClick={onNavigate}
        >
          Search
        </Link>
      )}
    </>
  );
}

function Header() {
  const navigate = useNavigate();
  const { headerContent } = useHeader();
  const [menuOpen, setMenuOpen] = useState(false);

  const fetchAndNavigateToRandomAlbum = useCallback(async () => {
    try {
      const result = await fetchQuery<HeaderRandomAlbumQueryType>(
        RelayEnvironment,
        HeaderRandomAlbumQuery,
        {},
      ).toPromise();

      if (result?.randomAlbum?.id) {
        await navigate({
          to: `/album/$id`,
          params: { id: result.randomAlbum.id },
        });
      }
    } catch (error) {
      console.error("Failed to fetch random album:", error);
    }
  }, [navigate]);

  return (
    <header className="fixed top-0 left-0 right-0 h-12 bg-background border-b px-2 md:px-6 flex items-center justify-between z-50 overflow-hidden">
      <div className="flex items-center gap-1 md:gap-4 min-w-0 relative z-10">
        <Button
          type="text"
          size="small"
          className="md:hidden shrink-0"
          aria-label="Open navigation menu"
          icon={<Menu />}
          onClick={() => setMenuOpen(true)}
        />
        <Drawer
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          title="Tele Grab"
          placement="left"
          width={240}
          pushBackground={false}
        >
          <nav className="flex flex-col px-2 gap-1">
            <NavLinks onNavigate={() => setMenuOpen(false)} />
          </nav>
        </Drawer>

        <Link to="/" activeOptions={{ exact: true }}>
          <h1 className="font-bold text-lg truncate whitespace-nowrap">
            Tele Grab
          </h1>
        </Link>
        <nav className="hidden md:flex items-center gap-1">
          <NavLinks />
        </nav>
        <Button
          type="text"
          size="small"
          className="hidden md:inline-flex"
          onClick={fetchAndNavigateToRandomAlbum}
        >
          Lucky
        </Button>
      </div>
      <div className="flex items-center gap-1 md:gap-2 shrink-0">
        {headerContent}
        <ThemeToggle />
      </div>
    </header>
  );
}

export default memo(Header);
