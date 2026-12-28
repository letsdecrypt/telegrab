import { useState } from "react";
import { graphql, useLazyLoadQuery } from "react-relay";
import { Link } from "@tanstack/react-router";
import {
  Button,
  Divider,
  Pagination,
  Select,
  Table,
  Tag,
  Title,
  type TableColumn,
  type TableRecord,
} from "@animal-island/react";
import type { AdminAlbumsQuery as AdminAlbumsQueryType } from "./__generated__/AdminAlbumsQuery.graphql";
import { parentClz } from "@/constants";
import { cn } from "@/lib/utils";
import { RefreshCcw } from "@/lib/icons";

const AdminAlbumsQuery = graphql`
  query AdminAlbumsQuery($page: Int!, $pageSize: Int!, $status: Int) {
    albumList(page: $page, pageSize: $pageSize, status: $status) {
      albums {
        id
        albumId
        title
        pageTitle
        status
        url
        count
      }
      total
      page
      pageSize
      totalPages
    }
  }
`;

const STATUS_OPTIONS = [
  { key: "all", label: "All statuses" },
  { key: "0", label: "0 · Imported" },
  { key: "1", label: "1 · Parsed" },
  { key: "2", label: "2 · Downloaded" },
  { key: "3", label: "3 · Archived" },
];

const STATUS_META: Record<
  number,
  { label: string; color: "default" | "app-blue" | "app-green" | "app-teal" }
> = {
  0: { label: "Imported", color: "default" },
  1: { label: "Parsed", color: "app-blue" },
  2: { label: "Downloaded", color: "app-green" },
  3: { label: "Archived", color: "app-teal" },
};

type Row = {
  id: string;
  albumId: number;
  title: string;
  pageTitle: string;
  status: number;
  url: string;
  count: number;
};

function AdminAlbums() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [status, setStatus] = useState("all");
  const [refreshKey, setRefreshKey] = useState(0);

  const data = useLazyLoadQuery<AdminAlbumsQueryType>(
    AdminAlbumsQuery,
    {
      page,
      pageSize,
      status: status === "all" ? null : Number(status),
    },
    { fetchPolicy: "store-or-network", fetchKey: refreshKey },
  );

  const result = data.albumList;
  const rows: Array<Row & TableRecord> = result.albums.map((album) => ({
    id: album.id,
    albumId: album.albumId,
    title: album.title ?? "Untitled",
    pageTitle: album.pageTitle ?? "",
    status: album.status,
    url: album.url,
    count: album.count,
  }));

  const columns: TableColumn[] = [
    {
      title: "Album",
      dataIndex: "title",
      render: (_value, record) => {
        const row = record as unknown as Row;
        return (
          <div className="min-w-0">
            <Link
              to="/album/$id"
              params={{ id: row.id }}
              className="font-medium underline-offset-2 hover:underline"
            >
              {row.title}
            </Link>
            <div
              className="text-xs truncate max-w-[360px]"
              style={{ color: "var(--animal-text-color-secondary)" }}
            >
              {row.pageTitle || row.url}
            </div>
          </div>
        );
      },
    },
    {
      title: "Status",
      dataIndex: "status",
      width: 130,
      render: (_value, record) => {
        const row = record as unknown as Row;
        const meta = STATUS_META[row.status] ?? {
          label: `Status ${row.status}`,
          color: "default" as const,
        };
        return (
          <Tag size="small" color={meta.color} variant="soft">
            {meta.label}
          </Tag>
        );
      },
    },
    {
      title: "Images",
      dataIndex: "count",
      width: 90,
      align: "right",
    },
    {
      title: "Internal ID",
      dataIndex: "albumId",
      width: 110,
      align: "right",
    },
  ];

  return (
    <main
      className={cn(parentClz, "overflow-visible")}
      style={{ minHeight: "calc(100vh - 48px)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
        <div>
          <Title size="middle" variant="ribbon">
            Admin Albums
          </Title>
          <p
            className="text-xs mt-1"
            style={{ color: "var(--animal-text-color-secondary)" }}
          >
            Offset-paginated full album list (albumList query, no keyword).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            options={STATUS_OPTIONS}
            value={status}
            onChange={(key) => {
              setStatus(key);
              setPage(1);
            }}
            ariaLabel="Filter albums by status"
            className="w-44"
          />
          <Button
            type="default"
            size="small"
            icon={<RefreshCcw />}
            onClick={() => setRefreshKey((k) => k + 1)}
          >
            Refresh
          </Button>
        </div>
      </div>

      <Divider type="thin" animated={false} />

      <Table
        columns={columns}
        dataSource={rows}
        rowKey="id"
        striped
        loading={false}
        className="mt-3"
      />

      <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
        <span
          className="text-xs"
          style={{ color: "var(--animal-text-color-secondary)" }}
        >
          Total {result.total} albums · page {result.page}/{result.totalPages || 1}
        </span>
        <Pagination
          total={result.total}
          current={result.page}
          pageSize={pageSize}
          showSizeChanger
          pageSizeOptions={[10, 20, 50, 100]}
          showTotal
          onChange={(nextPage, nextSize) => {
            setPage(nextPage);
            setPageSize(nextSize);
          }}
        />
      </div>
    </main>
  );
}

export default AdminAlbums;
