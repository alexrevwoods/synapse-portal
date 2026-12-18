import { useEffect, useState } from "react";
import { Copy, Download, QrCode, Share2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";

export default function PortalShare({
  username,
  owner = false,
}: {
  username: string;
  owner?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [list, setList] = useState(false);
  const [image, setImage] = useState("");
  const [failed, setFailed] = useState(false);
  const url = open
    ? `${window.location.origin}/${encodeURIComponent(username)}${list ? "?tab=links" : ""}`
    : "";
  const track = trpc.portal.track.useMutation();
  const shared = () => {
    if (!owner) track.mutate({ username, eventType: "portal_share" });
  };
  useEffect(() => {
    if (!url) return;
    let ignore = false;
    setImage("");
    setFailed(false);
    import("qrcode-generator")
      .then(({ default: qr }) => {
        if (ignore) return;
        const code = qr(0, "M");
        code.addData(url);
        code.make();
        const n = code.getModuleCount(),
          cell = 24;
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = (n + 8) * cell;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#080b14";
        for (let r = 0; r < n; r++)
          for (let c = 0; c < n; c++)
            if (code.isDark(r, c))
              ctx.fillRect((c + 4) * cell, (r + 4) * cell, cell, cell);
        setImage(canvas.toDataURL("image/png"));
      })
      .catch(() => {
        if (!ignore) setFailed(true);
      });
    return () => {
      ignore = true;
    };
  }, [url]);
  async function send(native = false) {
    try {
      if (native)
        await navigator.share({ title: `@${username} · WhoAreWe`, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Portal link copied");
      }
      shared();
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        window.prompt("Copy this Portal link", url);
    }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          title="Share Portal or get a QR code"
          aria-label="Share Portal"
          className={
            owner
              ? "secondary-button !min-h-11 !px-3 !py-2.5 !text-xs"
              : "grid h-11 w-11 place-items-center rounded-xl border border-white/15 bg-white/[.03] text-slate-200 hover:text-cyan-200"
          }
        >
          {owner ? (
            <>
              <QrCode size={16} />
              QR code
            </>
          ) : (
            <Share2 size={17} />
          )}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto border-white/15 bg-[#0c1424] text-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="break-all">Share @{username}</DialogTitle>
          <DialogDescription className="text-slate-300">
            Choose what visitors see when they scan or open the link.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          {["Network map", "Link list"].map((text, i) => (
            <button
              key={text}
              aria-pressed={list === !!i}
              onClick={() => {
                setImage("");
                setList(!!i);
              }}
              disabled={list === !!i}
              className="min-h-11 rounded-xl border border-white/10 text-sm font-semibold aria-pressed:border-cyan-300/50 aria-pressed:bg-cyan-300/10 aria-pressed:text-cyan-200"
            >
              {text}
            </button>
          ))}
        </div>
        {image ? (
          <img
            className="mx-auto w-48 rounded-xl"
            alt={`QR code for @${username}`}
            src={image}
          />
        ) : (
          <p className="text-center text-sm text-slate-300">
            {failed
              ? "QR code unavailable. You can still copy the link."
              : "Preparing QR code…"}
          </p>
        )}
        <input
          aria-label="Public link"
          readOnly
          value={url}
          onFocus={e => e.target.select()}
          className="w-full rounded-lg bg-black/20 px-3 py-3 text-sm text-slate-300"
        />
        <div className="flex flex-wrap gap-2">
          <button
            className="primary-button flex-1 !px-3 !text-xs"
            onClick={() => send()}
          >
            <Copy size={16} />
            Copy link
          </button>
          {image && (
            <a
              className="secondary-button flex-1 !px-3 !text-xs"
              href={image}
              download={`${username}-${list ? "links" : "map"}-qr.png`}
            >
              <Download size={16} />
              Save QR
            </a>
          )}
          {open && typeof navigator.share === "function" && (
            <button
              className="secondary-button !px-3"
              aria-label="Share using device"
              onClick={() => send(true)}
            >
              <Share2 size={17} />
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
