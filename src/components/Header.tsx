import clsx from "clsx";
import { type PropsWithChildren, useCallback } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { fetchQuery } from "react-relay";
import { RelayEnvironment } from "../relay/RelayEnvironment.ts";
import type { HeaderRandomAlbumQuery as HeaderRandomAlbumQueryType } from "./__generated__/HeaderRandomAlbumQuery.graphql.ts";
import { graphql } from "relay-runtime";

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
    <header
      className={clsx(
        "fixed top-0 left-0 right-0 h-12",
        "bg-white px-4 md:px-6",
        "flex items-center justify-between",
        "shadow-sm z-50 overflow-hidden",
      )}
    >
      <div>
        <Link to="/" activeOptions={{ exact: true }} className="inline-block">
          <h1 className="font-bold text-lg">Tele Grab</h1>
        </Link>
        <button
          className="inline-block m-4"
          onClick={fetchAndNavigateToRandomAlbum}
        >
          Random Album
        </button>
      </div>
      {props.children}
    </header>
  );
}
export default Header;
