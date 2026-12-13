import { memo, useCallback } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { fetchQuery } from "react-relay";
import { RelayEnvironment } from "@/relay/RelayEnvironment";
import type { HeaderRandomAlbumQuery as HeaderRandomAlbumQueryType } from "./__generated__/HeaderRandomAlbumQuery.graphql";
import { graphql } from "relay-runtime";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useHeader } from "@/contexts/HeaderContext";

const HeaderRandomAlbumQuery = graphql`
  query HeaderRandomAlbumQuery {
    randomAlbum {
      id
    }
  }
`;

function Header() {
  const navigate = useNavigate();
  const { headerContent } = useHeader();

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
    <header className="fixed top-0 left-0 right-0 h-12 bg-background border-b px-4 md:px-6 flex items-center justify-between z-50 overflow-hidden">
      <div className="flex items-center gap-4">
        <Link to="/" activeOptions={{ exact: true }}>
          <h1 className="font-bold text-lg truncate whitespace-nowrap">
            Tele Grab
          </h1>
        </Link>
        <nav className="flex items-center gap-1">
          <Link
            to="/import"
            className="text-sm text-muted-foreground hover:text-foreground px-2 py-1 rounded-md"
            activeProps={{ className: "text-foreground font-medium" }}
          >
            Import
          </Link>
          <Link
            to="/tasks"
            className="text-sm text-muted-foreground hover:text-foreground px-2 py-1 rounded-md"
            activeProps={{ className: "text-foreground font-medium" }}
          >
            Tasks
          </Link>
          <Link
            to="/duplicates"
            className="text-sm text-muted-foreground hover:text-foreground px-2 py-1 rounded-md"
            activeProps={{ className: "text-foreground font-medium" }}
          >
            Duplicates
          </Link>
          <Link
            to="/stats"
            className="text-sm text-muted-foreground hover:text-foreground px-2 py-1 rounded-md"
            activeProps={{ className: "text-foreground font-medium" }}
          >
            Stats
          </Link>
          <Link
            to="/favorites"
            className="text-sm text-muted-foreground hover:text-foreground px-2 py-1 rounded-md"
            activeProps={{ className: "text-foreground font-medium" }}
          >
            Favorites
          </Link>
        </nav>
        <Button
          variant="ghost"
          size="sm"
          onClick={fetchAndNavigateToRandomAlbum}
        >
          Lucky
        </Button>
      </div>
      <div className="flex items-center gap-2">
        {headerContent}
        <ThemeToggle />
      </div>
    </header>
  );
}

// Memoize Header to prevent re-renders when parent changes
export default memo(Header);
