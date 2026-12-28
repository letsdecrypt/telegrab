import { useState } from "react";
import { graphql, useMutation } from "react-relay";
import type { MetadataEditorUpdateMutation } from "./__generated__/MetadataEditorUpdateMutation.graphql";
import { Button, Input, Switch } from "@animal-island/react";
import { toast } from "@/lib/notify";

const MetadataEditorUpdateMutation = graphql`
  mutation MetadataEditorUpdateMutation($input: UpdateAlbumInput!) {
    updateAlbum(input: $input) {
      album {
        id
        title
      }
    }
  }
`;

export type AlbumMetadata = {
  title: string | null;
  series: string | null;
  number: string | null;
  issueCount: string | null;
  volume: string | null;
  summary: string | null;
  notes: string | null;
  year: number | null;
  month: number | null;
  day: number | null;
  writer: string | null;
  penciller: string | null;
  inker: string | null;
  colorist: string | null;
  letterer: string | null;
  coverArtist: string | null;
  editor: string | null;
  publisher: string | null;
  imprint: string | null;
  genre: string | null;
  metadataTags: string | null;
  web: string | null;
  language: string | null;
  format: string | null;
  blackAndWhite: boolean | null;
  characters: string | null;
  teams: string | null;
  locations: string | null;
  scanInformation: string | null;
  storyArc: string | null;
  seriesGroup: string | null;
  ageRating: string | null;
  communityRating: string | null;
  criticalRating: string | null;
};

type FieldSpec = {
  key: keyof AlbumMetadata;
  /** GraphQL UpdateAlbumInput field name */
  input: string;
  label: string;
  kind: "text" | "number" | "area" | "bool";
};

const GROUPS: { title: string; fields: FieldSpec[] }[] = [
  {
    title: "Series",
    fields: [
      { key: "title", input: "title", label: "Title", kind: "text" },
      { key: "series", input: "series", label: "Series", kind: "text" },
      { key: "number", input: "number", label: "Number", kind: "text" },
      { key: "issueCount", input: "count", label: "Issue count", kind: "text" },
      { key: "volume", input: "volume", label: "Volume", kind: "text" },
      { key: "year", input: "year", label: "Year", kind: "number" },
      { key: "month", input: "month", label: "Month", kind: "number" },
      { key: "day", input: "day", label: "Day", kind: "number" },
    ],
  },
  {
    title: "Credits",
    fields: [
      { key: "writer", input: "writer", label: "Writer", kind: "text" },
      { key: "penciller", input: "penciller", label: "Penciller", kind: "text" },
      { key: "inker", input: "inker", label: "Inker", kind: "text" },
      { key: "colorist", input: "colorist", label: "Colorist", kind: "text" },
      { key: "letterer", input: "letterer", label: "Letterer", kind: "text" },
      {
        key: "coverArtist",
        input: "coverArtist",
        label: "Cover artist",
        kind: "text",
      },
      { key: "editor", input: "editor", label: "Editor", kind: "text" },
    ],
  },
  {
    title: "Publication",
    fields: [
      { key: "publisher", input: "publisher", label: "Publisher", kind: "text" },
      { key: "imprint", input: "imprint", label: "Imprint", kind: "text" },
      { key: "genre", input: "genre", label: "Genre", kind: "text" },
      {
        key: "metadataTags",
        input: "tags",
        label: "Tags string",
        kind: "text",
      },
      { key: "web", input: "web", label: "Web", kind: "text" },
      { key: "language", input: "language", label: "Language", kind: "text" },
      { key: "format", input: "format", label: "Format", kind: "text" },
      {
        key: "blackAndWhite",
        input: "blackAndWhite",
        label: "Black & white",
        kind: "bool",
      },
    ],
  },
  {
    title: "Content",
    fields: [
      {
        key: "characters",
        input: "characters",
        label: "Characters",
        kind: "text",
      },
      { key: "teams", input: "teams", label: "Teams", kind: "text" },
      { key: "locations", input: "locations", label: "Locations", kind: "text" },
      { key: "storyArc", input: "storyArc", label: "Story arc", kind: "text" },
      {
        key: "seriesGroup",
        input: "seriesGroup",
        label: "Series group",
        kind: "text",
      },
      { key: "ageRating", input: "ageRating", label: "Age rating", kind: "text" },
      {
        key: "communityRating",
        input: "communityRating",
        label: "Community rating",
        kind: "text",
      },
      {
        key: "criticalRating",
        input: "criticalRating",
        label: "Critical rating",
        kind: "text",
      },
      {
        key: "scanInformation",
        input: "scanInformation",
        label: "Scan information",
        kind: "text",
      },
      { key: "summary", input: "summary", label: "Summary", kind: "area" },
      { key: "notes", input: "notes", label: "Notes", kind: "area" },
    ],
  },
];

function toDraft(album: AlbumMetadata): Record<string, string | boolean> {
  const draft: Record<string, string | boolean> = {};
  for (const group of GROUPS) {
    for (const f of group.fields) {
      const v = album[f.key];
      draft[f.key] =
        typeof v === "boolean" ? v : v === null || v === undefined ? "" : String(v);
    }
  }
  return draft;
}

export function MetadataEditor({ albumId, album }: { albumId: string; album: AlbumMetadata }) {
  const [draft, setDraft] = useState(() => toDraft(album));
  const [commit, isSaving] =
    useMutation<MetadataEditorUpdateMutation>(MetadataEditorUpdateMutation);

  const set = (key: string, value: string | boolean) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const save = () => {
    const input: Record<string, unknown> = { id: albumId };
    for (const group of GROUPS) {
      for (const f of group.fields) {
        const raw = draft[f.key];
        if (f.kind === "bool") {
          input[f.input] = Boolean(raw);
        } else if (raw === "") {
          input[f.input] = null;
        } else if (f.kind === "number") {
          const n = Number(raw);
          input[f.input] = Number.isFinite(n) ? Math.trunc(n) : null;
        } else {
          input[f.input] = raw;
        }
      }
    }
    commit({
      // Fields are assembled dynamically from the grouped form spec above;
      // all keys match the generated UpdateAlbumInput shape.
      variables: { input: input as never },
      onCompleted: () => {
        toast.success("Metadata saved");
      },
      onError: (err) => {
        toast.error(err.message);
      },
    });
  };

  return (
    <div className="space-y-5">
      {GROUPS.map((group) => (
        <div key={group.title} className="space-y-2">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            {group.title}
          </h4>
          {group.fields.map((f) => (
            <div key={f.key} className="space-y-1">
              {f.kind === "bool" ? (
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium" htmlFor={`md-${f.key}`}>
                    {f.label}
                  </label>
                  <Switch
                    checked={Boolean(draft[f.key])}
                    ariaLabel={f.label}
                    onChange={(v) => set(f.key, v)}
                  />
                </div>
              ) : (
                <>
                  <label
                    htmlFor={`md-${f.key}`}
                    className="text-xs font-medium"
                  >
                    {f.label}
                  </label>
                  {f.kind === "area" ? (
                    <textarea
                      id={`md-${f.key}`}
                      value={String(draft[f.key] ?? "")}
                      onChange={(e) => set(f.key, e.target.value)}
                      rows={3}
                      className="animal-textarea text-sm"
                    />
                  ) : (
                    <Input
                      id={`md-${f.key}`}
                      type={f.kind === "number" ? "number" : "text"}
                      value={String(draft[f.key] ?? "")}
                      onChange={(e) => set(f.key, e.target.value)}
                      className="h-8 text-sm"
                    />
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      ))}
      <Button
        type="primary"
        size="small"
        block
        loading={isSaving}
        disabled={isSaving}
        onClick={save}
      >
        {isSaving ? "Saving…" : "Save metadata"}
      </Button>
    </div>
  );
}
