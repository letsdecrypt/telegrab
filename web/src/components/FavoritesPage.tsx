import { graphql, useLazyLoadQuery } from "react-relay";
import { useEffect, useState, type ReactNode } from "react";
import type { FavoritesPageQuery as FavoritesPageQueryType } from "./__generated__/FavoritesPageQuery.graphql";
import type { AlbumFragment$key } from "@/graphql/__generated__/AlbumFragment.graphql";
import Album from "./Album";
import { Button, NoData, Tabs, Title } from "@animal-island/react";
import { parentClz } from "@/constants";
import { cn } from "@/lib/utils";
import {
  listFavorites,
  listHistory,
  clearHistory,
  removeHistory,
} from "@/stores/favoritesStore";
import { Trash2 } from "@/lib/icons";

const FavoritesPageQuery = graphql`
  query FavoritesPageQuery($ids: [String!]!) {
    nodes(ids: $ids) {
      __typename
      ... on Album @alias {
        ...AlbumFragment
      }
    }
  }
`;


type ListRecord = { albumId: string; title: string };

function AlbumCard({ nodeRef }: { nodeRef: AlbumFragment$key }) {
  return <Album album={nodeRef} />;
}
/**
 * Batch-load albums for the given global ids and render them as gallery
 * cards. `data.nodes[i]` corresponds to `ids[i]` (null when unavailable).
 */
function IdsGrid({
  ids,
  renderOverlay,
  unavailableText,
}: {
  ids: string[];
  renderOverlay?: (albumId: string) => ReactNode;
  unavailableText: string;
}) {
  const data = useLazyLoadQuery<FavoritesPageQueryType>(
    FavoritesPageQuery,
    { ids },
    { fetchPolicy: "store-and-network" },
  );
  const nodes = data.nodes;
  const available = nodes.filter(
    (n) => n !== null && n !== undefined && n.__typename === "Album" && n.Album,
  );
  if (available.length === 0) {
    return <NoData description={unavailableText} />;
  }
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 md:gap-4 p-2">
      {nodes.map((node, i) => {
        if (node === null || node === undefined || !node.Album) {
          return (
            <div
              key={ids[i]}
              className="rounded-lg border p-4 text-xs text-muted-foreground"
            >
              Album unavailable
            </div>
          );
        }
        return (
          <div key={ids[i]} className="relative">
            <AlbumCard nodeRef={node.Album} />
            {renderOverlay?.(ids[i])}
          </div>
        );
      })}
    </div>
  );
}

function RecordsGrid({
  load,
  emptyText,
  renderOverlay,
}: {
  load: () => Promise<ListRecord[]>;
  emptyText: string;
  renderOverlay?: (albumId: string) => ReactNode;
}) {
  const [records, setRecords] = useState<ListRecord[] | null>(null);

  useEffect(() => {
    load()
      .then(setRecords)
      .catch((e) => console.error("Failed to load records:", e));
  }, [load]);

  if (records === null) {
    return <p className="text-sm text-muted-foreground py-8">Loading…</p>;
  }
  if (records.length === 0) {
    return <NoData description={emptyText} />;
  }
  return (
    <IdsGrid
      ids={records.map((r) => r.albumId)}
      renderOverlay={renderOverlay}
      unavailableText={emptyText}
    />
  );
}

export function FavoritesPage() {
  const [historyCleared, setHistoryCleared] = useState(0);

  return (
    <main
      className={cn(parentClz, "overflow-visible")}
      style={{ minHeight: "calc(100vh - 48px)" }}
    >
      <div className="pt-4">
        <Title size="middle" variant="ribbon">
          Favorites &amp; History
        </Title>
        <p className="text-xs text-muted-foreground mt-1">
          Stored locally in this browser only
        </p>
      </div>
      <Tabs
        defaultActiveKey="favorites"
        className="mt-2"
        ariaLabel="Favorites and history"
        items={[
          {
            key: "favorites",
            label: "Favorites",
            children: (
              <RecordsGrid
                load={listFavorites}
                emptyText="No favorites yet — tap the heart on an album to add it"
              />
            ),
          },
          {
            key: "recent",
            label: "Recent",
            children: (
              <>
                <div className="flex justify-end p-2">
                  <Button
                    type="text"
                    size="small"
                    icon={<Trash2 />}
                    onClick={async () => {
                      await clearHistory();
                      setHistoryCleared((n) => n + 1);
                    }}
                  >
                    Clear history
                  </Button>
                </div>
                <RecordsGrid
                  key={historyCleared}
                  load={() => listHistory(100)}
                  emptyText={
                    historyCleared > 0
                      ? "History cleared"
                      : "Nothing viewed yet — albums you open appear here"
                  }
                  renderOverlay={(albumId) => (
                    <button
                      className="absolute top-2 right-2 z-10 rounded-full bg-background/80 p-1.5 text-muted-foreground hover:text-destructive"
                      title="Remove from history"
                      aria-label="Remove from history"
                      onClick={async (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        await removeHistory(albumId);
                        setHistoryCleared((n) => n + 1);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                />
              </>
            ),
          },
        ]}
      />
    </main>
  );
}

export default FavoritesPage;
