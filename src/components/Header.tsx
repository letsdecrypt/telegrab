import { type PropsWithChildren, useCallback } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { fetchQuery } from "react-relay";
import { RelayEnvironment } from "../relay/RelayEnvironment.ts";
import type { HeaderRandomAlbumQuery as HeaderRandomAlbumQueryType } from "./__generated__/HeaderRandomAlbumQuery.graphql.ts";
import { graphql } from "relay-runtime";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

const HeaderRandomAlbumQuery = graphql`
  query HeaderRandomAlbumQuery {
    randomAlbum {
      id
    }
  }
`;

function Header(props: PropsWithChildren) {
  const navigate = useNavigate();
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
        <Button
          variant="ghost"
          size="sm"
          onClick={fetchAndNavigateToRandomAlbum}
        >
          Lucky
        </Button>
      </div>
      <div className="flex items-center gap-2">
        {props.children}
        <ThemeToggle />
      </div>
    </header>
  );
}
export default Header;
