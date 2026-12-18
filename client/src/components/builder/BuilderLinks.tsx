import { useState } from "react";
import {
  Eye,
  EyeOff,
  ExternalLink,
  Link2,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import {
  type BuilderNode,
  draftKey,
  nextPosition,
  nodeOptions,
  normalizeDestination,
  relationshipOptions,
} from "./builderModel";
import { useBuilderDraft } from "./useBuilderDraft";

type Props = {
  accountId: number;
  profileId: number;
  nodes: BuilderNode[];
  onChange: () => void;
  onSelect: (id: number) => void;
};
const blank = {
  type: "web" as BuilderNode["type"],
  title: "",
  targetUrl: "",
  subtitle: "",
  description: "",
  isPublic: true,
  accentColor: "#77e6fb",
  portalRelationshipType: "related" as NonNullable<
    BuilderNode["portalRelationshipType"]
  >,
  portalRelationshipLabel: "",
};
function LinkForm({
  node,
  accountId,
  profileId,
  nodes,
  onChange,
  onClose,
}: Props & { node?: BuilderNode; onClose: () => void }) {
  const initial = node
    ? {
        ...blank,
        type: node.type,
        title: node.title,
        targetUrl: node.targetUrl || "",
        subtitle: node.subtitle || "",
        description: node.description || "",
        isPublic: node.isPublic,
        accentColor: node.accentColor || blank.accentColor,
        portalRelationshipType:
          node.portalRelationshipType || ("related" as const),
        portalRelationshipLabel: node.portalRelationshipLabel || "",
      }
    : blank;
  const draft = useBuilderDraft(
    draftKey(accountId, profileId, node ? `node:${node.id}` : "new-link"),
    initial
  );
  const value = draft.value;
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const create = trpc.profile.createNode.useMutation();
  const update = trpc.profile.saveNode.useMutation();
  const remove = trpc.nodes.delete.useMutation();
  const busy = create.isPending || update.isPending || remove.isPending;
  const change = <K extends keyof typeof blank>(
    key: K,
    next: (typeof blank)[K]
  ) => {
    draft.setValue({ ...value, [key]: next });
    setSaved(false);
    setError("");
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError("");
    try {
      const destination = node?.internalProfileId
        ? undefined
        : normalizeDestination(value.targetUrl);
      const sent = value;
      if (node) {
        const { type, ...updates } = value;
        await update.mutateAsync({
          profileId,
          nodeId: node.id,
          ...updates,
          targetUrl: destination,
        });
      } else {
        const position = nextPosition(nodes);
        await create.mutateAsync({
          profileId,
          ...value,
          title: value.title.trim(),
          targetUrl: destination || "",
          positionX: position.positionX,
          positionY: position.positionY,
        });
      }
      draft.markSaved(sent);
      setSaved(true);
      onChange();
      if (!node) {
        draft.discard();
        onClose();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save. Your draft is still here; please retry."
      );
    }
  };
  return (
    <form onSubmit={save} className="builder-link-form">
      <fieldset disabled={busy} className="min-w-0">
        <div className="builder-row">
          <h3>{node ? `Edit ${node.title}` : "Add a link"}</h3>
          <button
            type="button"
            className="builder-icon"
            aria-label="Close link editor; keep draft"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <div className="builder-fields">
          <label>
            Link title
            <input
              autoFocus
              required
              maxLength={160}
              value={value.title}
              onChange={e => change("title", e.target.value)}
              placeholder="My latest work"
            />
          </label>
          <label>
            Destination
            {node?.internalProfileId ? (
              <p className="builder-note">
                Manual shortcut to @
                {node.linkedPortal?.username || "your Portal"}. Hiding or
                deleting this shortcut does not remove the automatic account
                link to your Main Portal. Draft Portals stay private.
              </p>
            ) : (
              <input
                inputMode="url"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={2048}
                value={value.targetUrl}
                onChange={e => change("targetUrl", e.target.value)}
                placeholder="example.com, mailto: or tel:"
              />
            )}
          </label>
        </div>
        <p className="builder-note">
          Website addresses get https:// automatically. Leave empty for an
          information-only card.
        </p>
        <label className="builder-check">
          <input
            type="checkbox"
            checked={value.isPublic}
            onChange={e => change("isPublic", e.target.checked)}
          />{" "}
          Visible on your published Portal{" "}
          <span>{value.isPublic ? "Public" : "Hidden"}</span>
        </label>
        <details className="builder-advanced">
          <summary>More options · category, context & appearance</summary>
          <div className="builder-fields">
            {!node && (
              <label>
                Category
                <select
                  value={value.type}
                  onChange={e =>
                    change("type", e.target.value as BuilderNode["type"])
                  }
                >
                  {nodeOptions.map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Subtitle
              <input
                maxLength={220}
                value={value.subtitle}
                onChange={e => change("subtitle", e.target.value)}
              />
            </label>
            <label>
              Context
              <textarea
                rows={3}
                maxLength={1000}
                value={value.description}
                onChange={e => change("description", e.target.value)}
              />
            </label>
            {node && (
              <label>
                Accent color
                <input
                  type="color"
                  value={value.accentColor}
                  onChange={e => change("accentColor", e.target.value)}
                />
              </label>
            )}
            {node?.type === "portal" && (
              <>
                <label>
                  Relationship
                  <select
                    value={value.portalRelationshipType}
                    onChange={e =>
                      change(
                        "portalRelationshipType",
                        e.target.value as typeof value.portalRelationshipType
                      )
                    }
                  >
                    {relationshipOptions.map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Relationship label
                  <input
                    maxLength={72}
                    value={value.portalRelationshipLabel}
                    onChange={e =>
                      change("portalRelationshipLabel", e.target.value)
                    }
                  />
                </label>
              </>
            )}
          </div>
        </details>
        {error && (
          <p role="alert" className="builder-error">
            {error}
          </p>
        )}
        <p role="status" className="builder-note">
          {busy
            ? "Saving changes…"
            : draft.storageError
              ? "Browser storage is unavailable. Save before leaving this page."
              : draft.dirty
                ? `${draft.restored ? "Recovered draft. " : ""}Unsaved changes · kept on this device for this identity.`
                : saved
                  ? "Saved to your Portal."
                  : "Changes appear to visitors only after you save."}
        </p>
        <div className="builder-actions">
          {node && (
            <button
              type="button"
              className="builder-danger"
              disabled={busy}
              onClick={async () => {
                if (
                  !window.confirm(
                    `Delete “${node.title}” and its relationships? This cannot be undone.`
                  )
                )
                  return;
                try {
                  await remove.mutateAsync({ profileId, nodeId: node.id });
                  draft.discard();
                  onChange();
                  onClose();
                } catch (err) {
                  setError(
                    err instanceof Error
                      ? err.message
                      : "Could not delete link."
                  );
                }
              }}
            >
              <Trash2 size={15} /> Delete
            </button>
          )}
          {draft.dirty && (
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={() => {
                if (window.confirm("Discard this unfinished link draft?"))
                  draft.discard();
              }}
            >
              Discard draft
            </button>
          )}
          <button
            type="submit"
            className="primary-button"
            disabled={busy || !value.title.trim()}
          >
            <Save size={15} />{" "}
            {busy ? "Saving…" : node ? "Save link" : "Add link"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
export default function BuilderLinks(props: Props) {
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const visibility = trpc.profile.saveNode.useMutation({
    onSuccess: () => {
      setError("");
      props.onChange();
    },
    onError: e => setError(e.message),
  });
  const matches = props.nodes.filter(
    n =>
      `${n.title} ${n.targetUrl || ""} ${n.subtitle || ""}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (filter === "all" || (filter === "visible" ? n.isPublic : !n.isPublic))
  );
  return (
    <section className="builder-panel" id="builder-links">
      <div className="builder-row">
        <div>
          <span className="eyebrow">Your destinations</span>
          <h2>Add a link. Make it yours.</h2>
          <p className="builder-note">
            A simple list to manage every destination. The map stays in sync.
          </p>
        </div>
        <button
          className="primary-button"
          aria-expanded={editing === "new"}
          onClick={() => setEditing(editing === "new" ? null : "new")}
        >
          <Plus size={17} /> Add a link
        </button>
      </div>
      <div className="builder-stats">
        <span>{props.nodes.filter(n => n.isPublic).length} visible</span>
        <span>{props.nodes.filter(n => !n.isPublic).length} hidden</span>
        <a href="#graph-editor">Arrange the map ↓</a>
      </div>
      {editing === "new" && (
        <LinkForm key="new" {...props} onClose={() => setEditing(null)} />
      )}
      {props.nodes.length > 3 && (
        <div className="builder-search">
          <label>
            <Search size={16} />
            <input
              aria-label="Find a link"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Find a link…"
            />
          </label>
          <select
            aria-label="Filter by visibility"
            value={filter}
            onChange={e => setFilter(e.target.value)}
          >
            <option value="all">All links</option>
            <option value="visible">Visible</option>
            <option value="hidden">Hidden</option>
          </select>
        </div>
      )}
      {error && (
        <p role="alert" className="builder-error">
          {error}
        </p>
      )}
      <div className="builder-link-list">
        {matches.map(node => (
          <article
            key={node.id}
            className={`builder-link ${!node.isPublic ? "is-hidden" : ""}`}
          >
            <div className="builder-link-summary">
              <span className="builder-link-glyph">
                <Link2 size={19} />
              </span>
              <button
                className="builder-link-title"
                onClick={() => setEditing(editing === node.id ? null : node.id)}
                aria-expanded={editing === node.id}
              >
                <strong>{node.title}</strong>
                <span>
                  {node.targetUrl || "Information card · no destination"}
                </span>
                <small>
                  {node.isPublic ? "Visible" : "Hidden from visitors"} ·{" "}
                  {node.type}
                </small>
              </button>
              <button
                className="builder-icon"
                disabled={visibility.isPending}
                aria-label={`${node.isPublic ? "Hide" : "Show"} ${node.title}`}
                title={
                  node.isPublic ? "Hide from visitors" : "Show to visitors"
                }
                onClick={() =>
                  visibility.mutate({
                    profileId: props.profileId,
                    nodeId: node.id,
                    isPublic: !node.isPublic,
                  })
                }
              >
                {node.isPublic ? <Eye size={18} /> : <EyeOff size={18} />}
              </button>
              <button
                className="builder-icon"
                aria-label={`Edit ${node.title}`}
                onClick={() => setEditing(editing === node.id ? null : node.id)}
              >
                <Pencil size={17} />
              </button>
            </div>
            {editing === node.id && (
              <>
                <LinkForm
                  key={node.id}
                  {...props}
                  node={node}
                  onClose={() => setEditing(null)}
                />
                <button
                  className="builder-map-link"
                  onClick={() => {
                    props.onSelect(node.id);
                    document
                      .getElementById("graph-editor")
                      ?.scrollIntoView({ block: "start" });
                  }}
                >
                  <ExternalLink size={14} /> Locate on map
                </button>
              </>
            )}
          </article>
        ))}
      </div>
      {!matches.length && (
        <div className="builder-empty">
          <Link2 size={26} />
          <h3>
            {props.nodes.length
              ? "No matching links"
              : "Your next click starts here."}
          </h3>
          <p>
            {props.nodes.length
              ? "Try a different search or visibility filter."
              : "Add your website, social account, booking page, or latest project."}
          </p>
        </div>
      )}
    </section>
  );
}
