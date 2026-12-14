import { type Card } from "./card";

export function CardEditor({
  card,
  patch,
  busy,
  error,
}: {
  card: Card;
  patch: (changes: Partial<Card>) => void;
  busy: (state: boolean) => void;
  error: (message: string) => void;
}) {
  async function upload(file: File) {
    busy(true);
    error("");
    try {
      if (
        file.size > 12000000 ||
        !["image/jpeg", "image/png", "image/webp"].includes(file.type)
      )
        throw Error();
      const image = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1800 / Math.max(image.width, image.height));
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas
        .getContext("2d")!
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close();
      const chart = canvas.toDataURL("image/webp", 0.86);
      if (!chart.startsWith("data:image/webp;") || chart.length > 1500000)
        throw Error();
      patch({ chart, has_chart: true, public_chart: false });
    } catch {
      error(
        "Could not process chart. Try a smaller PNG, JPEG or WebP under 12 MB.",
      );
    } finally {
      busy(false);
    }
  }
  return (
    <>
      <div className="eyebrow">Research Hub / Optional public preview</div>
      <div className="research-filters">
        <label>
          Sentiment
          <select
            value={card.sentiment}
            onChange={(e) =>
              patch({ sentiment: e.target.value as Card["sentiment"] })
            }
          >
            {["Neutral", "Bullish", "Bearish"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Timeframe
          <input
            maxLength={32}
            value={card.timeframe}
            placeholder="e.g. 4H"
            onChange={(e) => patch({ timeframe: e.target.value })}
          />
        </label>
      </div>
      <label>
        Public summary
        <textarea
          rows={5}
          maxLength={1600}
          value={card.summary}
          onChange={(e) => patch({ summary: e.target.value })}
          placeholder="Explain the market context. Keep private levels and trade plans below."
        />
      </label>
      <label className="account-check">
        <input
          type="checkbox"
          checked={card.approved}
          onChange={(e) => patch({ approved: e.target.checked })}
        />
        Approve public preview on publication, including title, instrument,
        category, type, date, sentiment, timeframe and summary
      </label>
      <label className="account-check">
        <input
          type="checkbox"
          checked={card.featured}
          onChange={(e) => patch({ featured: e.target.checked })}
        />
        Feature on Research Hub
      </label>
      <label>
        Annotated chart · private by default
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void upload(file);
          }}
        />
      </label>
      {card.has_chart && (
        <>
          <label className="account-check">
            <input
              type="checkbox"
              checked={card.public_chart}
              onChange={(e) => patch({ public_chart: e.target.checked })}
            />
            Include this chart in the approved public preview
          </label>
          <button
            type="button"
            onClick={() =>
              patch({ chart: null, has_chart: false, public_chart: false })
            }
          >
            Remove chart
          </button>
        </>
      )}
      <div className="eyebrow">Member library / Private</div>
    </>
  );
}
