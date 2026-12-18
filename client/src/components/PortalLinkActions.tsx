import PortalShare from "./PortalShare";
import { Copy, ExternalLink } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { setActiveProfileId } from "./active-profile";

type Portal = { id: number; username: string; isPublished: boolean };
export default function PortalLinkActions({ portal }: { portal: Portal }) {
  const path = `/${encodeURIComponent(portal.username)}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        new URL(path, window.location.origin).href
      );
      toast.success("Public Portal link copied");
    } catch {
      toast.error(
        "Could not copy the link. Open your Portal and copy its address instead."
      );
    }
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href={portal.isPublished ? path : `/builder/${portal.id}`}
        target={portal.isPublished ? "_blank" : undefined}
        rel={portal.isPublished ? "noopener noreferrer" : undefined}
        onClick={() => setActiveProfileId(portal.id)}
        className="secondary-button !min-h-11 !px-3 !py-2.5 !text-xs"
      >
        <ExternalLink size={14} />
        {portal.isPublished ? "View Portal" : "Preview draft"}
      </Link>
      {portal.isPublished && <PortalShare username={portal.username} owner />}
      {portal.isPublished && (
        <button
          type="button"
          onClick={copy}
          className="secondary-button !min-h-11 !px-3 !py-2.5 !text-xs"
        >
          <Copy size={14} /> Copy link
        </button>
      )}
    </div>
  );
}
