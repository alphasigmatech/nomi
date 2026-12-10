import type { FormEvent } from "react";
import { categories, type Category } from "./watcher-model";

export function SymbolEntry({
  symbol,
  category,
  loaded,
  notice,
  storageNotice,
  onSymbolChange,
  onCategoryChange,
  onSubmit,
}: {
  symbol: string;
  category: Category;
  loaded: boolean;
  notice: string;
  storageNotice: string;
  onSymbolChange: (symbol: string) => void;
  onCategoryChange: (category: Category) => void;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <div className="symbol-entry">
      <form
        className="watcher-form"
        onSubmit={onSubmit}
        aria-label="Add a starred symbol"
      >
        <label>
          Symbol
          <input
            id="symbol-input"
            value={symbol}
            onChange={(event) => onSymbolChange(event.target.value)}
            placeholder="NASDAQ:AAPL"
            maxLength={80}
            autoCapitalize="characters"
            autoComplete="off"
            aria-describedby="symbol-help"
            required
          />
        </label>
        <label>
          Category
          <select
            id="symbol-category"
            value={category}
            onChange={(event) =>
              onCategoryChange(event.target.value as Category)
            }
          >
            {categories.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <button className="add-star" disabled={!loaded} type="submit">
          Add & star
        </button>
      </form>
      <p id="symbol-help" className="note symbol-help">
        Enter exchange:symbol, such as NASDAQ:AAPL, FX:EURUSD or
        COINBASE:BTCUSD.
      </p>
      <p className="note symbol-notice" role="status">
        {notice}
      </p>
      {storageNotice && (
        <p className="note amber" role="status">
          {storageNotice}
        </p>
      )}
    </div>
  );
}
