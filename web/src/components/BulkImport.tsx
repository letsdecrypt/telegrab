import { useState, useMemo } from "react";
import { graphql } from "relay-runtime";
import { useMutation } from "react-relay";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { Upload, CheckCircle2, Copy, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { HEADER_HEIGHT } from "@/constants";
import useTaskStore from "@/stores/taskStore";
import type {
  BulkImportMutation as BulkImportMutationType,
} from "./__generated__/BulkImportMutation.graphql";

const AddAlbumsMutation = graphql`
  mutation BulkImportMutation($urls: [String!]!, $enqueue: Boolean) {
    addAlbums(urls: $urls, enqueue: $enqueue) {
      added {
        id
        docId
        url
      }
      duplicated {
        id
        docId
        url
      }
      errors
      clientMutationId
    }
  }
`;

export default function ImportPage() {
  const [text, setText] = useState("");
  const [enqueue, setEnqueue] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const toggleTaskCenter = useTaskStore((s) => s.toggleOpen);
  const [commit] = useMutation<BulkImportMutationType>(AddAlbumsMutation);

  type ImportResult = {
    added: readonly { readonly id: string; readonly docId: number; readonly url: string }[];
    duplicated: readonly { readonly id: string; readonly docId: number; readonly url: string }[];
    errors: readonly string[];
  };
  const [result, setResult] = useState<ImportResult | null>(null);

  const urls = useMemo(
    () =>
      text
        .split(/[\n,;\s]+/)
        .map((u) => u.trim())
        .filter(Boolean),
    [text],
  );

  const handleImport = () => {
    if (urls.length === 0) {
      toast.info("Paste some URLs first");
      return;
    }
    setIsSubmitting(true);
    commit({
      variables: { urls, enqueue },
      onCompleted: (response, errors) => {
        setIsSubmitting(false);
        if (errors?.length) {
          toast.error(errors[0].message);
          return;
        }
        const payload = response.addAlbums;
        setResult(payload);
        const dup = payload.duplicated.length;
        const added = payload.added.length;
        const errs = payload.errors.length;
        let summary = `${added} imported`;
        if (dup) summary += `, ${dup} already existed`;
        if (errs) summary += `, ${errs} rejected`;
        if (added === 0 && errs) toast.error(summary);
        else toast.success(summary);
      },
      onError: (error) => {
        setIsSubmitting(false);
        toast.error(`Import failed: ${error.message}`);
      },
    });
  };

  return (
    <main
      className="absolute inset-0 overflow-y-auto px-4 md:px-6 py-4 space-y-6 bg-background text-foreground"
      style={{ paddingTop: HEADER_HEIGHT }}
    >
      <div className="flex items-center gap-2">
        <Upload className="h-5 w-5" />
        <h1 className="text-lg font-bold">Bulk Import</h1>
      </div>

      <p className="text-sm text-muted-foreground">
        Paste one URL per line (telegra.ph / teletype.in only). Duplicates are
        detected per-URL and reported, never re-imported.
      </p>

      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={"https://telegra.ph/xxx-01-01\nhttps://teletype.in/xxx"}
        className="min-h-48 font-mono text-xs"
      />

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={handleImport} disabled={isSubmitting || urls.length === 0}>
          <Upload className="h-4 w-4" />
          {isSubmitting
            ? "Importing..."
            : `Import ${urls.length || ""} URL${urls.length === 1 ? "" : "s"}`}
        </Button>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={enqueue}
            onChange={(e) => setEnqueue(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          also enqueue parse tasks
        </label>
        {enqueue && (
          <Button variant="link" size="sm" onClick={toggleTaskCenter}>
            watch progress in Task Center
          </Button>
        )}
        <span className="text-xs text-muted-foreground">
          {urls.length} URL(s) detected
        </span>
      </div>

      {result && (
        <div className="space-y-4">
          {result.added.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                Imported ({result.added.length})
              </h2>
              <ul className="text-xs space-y-1">
                {result.added.map((a) => (
                  <li key={a.id} className="flex items-center gap-2">
                    <Badge variant="outline">doc {a.docId}</Badge>
                    <Link
                      to="/album/$id"
                      params={{ id: a.id }}
                      className="text-muted-foreground hover:underline truncate max-w-xl"
                    >
                      {a.url}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {result.duplicated.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Copy className="h-4 w-4 text-muted-foreground" />
                Already existed ({result.duplicated.length})
              </h2>
              <ul className="text-xs space-y-1">
                {result.duplicated.map((a) => (
                  <li key={a.id} className="flex items-center gap-2">
                    <Badge variant="outline">doc {a.docId}</Badge>
                    <Link
                      to="/album/$id"
                      params={{ id: a.id }}
                      className="text-muted-foreground hover:underline truncate max-w-xl"
                    >
                      {a.url}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {result.errors.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <TriangleAlert className="h-4 w-4 text-destructive" />
                Rejected ({result.errors.length})
              </h2>
              <ul className="text-xs space-y-1">
                {result.errors.map((e) => (
                  <li key={e} className="text-destructive">
                    {e}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
