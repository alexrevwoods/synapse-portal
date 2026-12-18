import { useState } from "react";
import { Save } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { draftKey, normalizeDestination } from "./builderModel";
import { useBuilderDraft } from "./useBuilderDraft";
export default function BuilderDetails({
  accountId,
  profileId,
  profile,
  onChange,
}: {
  accountId: number;
  profileId: number;
  profile: {
    displayName: string;
    bio: string | null;
    location: string | null;
    websiteUrl: string | null;
  };
  onChange: () => void;
}) {
  const draft = useBuilderDraft(draftKey(accountId, profileId, "details"), {
    displayName: profile.displayName,
    bio: profile.bio || "",
    location: profile.location || "",
    websiteUrl: profile.websiteUrl || "",
  });
  const update = trpc.profile.update.useMutation();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const value = draft.value;
  return (
    <form
      className="builder-panel"
      onSubmit={async e => {
        e.preventDefault();
        setError("");
        try {
          const sent = value;
          await update.mutateAsync({
            profileId,
            ...value,
            websiteUrl: normalizeDestination(value.websiteUrl),
          });
          draft.markSaved(sent);
          setSaved(true);
          onChange();
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Could not save details."
          );
        }
      }}
    >
      <span className="eyebrow">Your identity</span>
      <h2>Make a good introduction.</h2>
      <div className="builder-fields">
        <label>
          Display name
          <input
            required
            minLength={2}
            maxLength={120}
            value={value.displayName}
            onChange={e => {
              draft.setValue({ ...value, displayName: e.target.value });
              setSaved(false);
            }}
          />
        </label>
        <label>
          Location
          <input
            maxLength={160}
            value={value.location}
            onChange={e =>
              draft.setValue({ ...value, location: e.target.value })
            }
          />
        </label>
        <label>
          Short biography
          <textarea
            maxLength={420}
            rows={3}
            value={value.bio}
            onChange={e => draft.setValue({ ...value, bio: e.target.value })}
          />
        </label>
        <label>
          Official website
          <input
            maxLength={2048}
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            value={value.websiteUrl}
            onChange={e =>
              draft.setValue({ ...value, websiteUrl: e.target.value })
            }
            placeholder="https://example.com"
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="builder-error">
          {error}
        </p>
      )}
      <div className="builder-row builder-save-bar">
        <p role="status" className="builder-note">
          {draft.storageError
            ? "Browser storage unavailable. Save before leaving."
            : update.isPending
              ? "Saving details…"
              : draft.dirty
                ? `${draft.restored ? "Recovered draft. " : ""}Unsaved details · kept for this identity on this device.`
                : saved
                  ? "Profile details saved."
                  : "Your name and introduction appear at the center of your Portal."}
        </p>
        <div className="builder-actions">
          {draft.dirty && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                if (window.confirm("Discard your unsaved profile details?"))
                  draft.discard();
              }}
            >
              Discard
            </button>
          )}
          <button
            className="primary-button"
            disabled={update.isPending || !draft.dirty}
          >
            <Save size={15} />
            {update.isPending ? "Saving…" : "Save details"}
          </button>
        </div>
      </div>
    </form>
  );
}
