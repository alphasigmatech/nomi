import type { FormEvent } from "react";
import {
  categories,
  knownSymbol,
  symbolSuggestions,
  type Category,
} from "./watcher-model";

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
  const query = symbol.trim().toUpperCase();
  const match = knownSymbol(query);
  const suggestions = query
    ? symbolSuggestions
        .filter(
          (item) =>
            item.symbol !== query &&
            (item.alias.includes(query) ||
              item.symbol.includes(query) ||
              item.name.toUpperCase().includes(query)),
        )
        .slice(0, 5)
    : [];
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
            disabled={!loaded}
            value={symbol}
            onChange={(event) => onSymbolChange(event.target.value)}
            placeholder={
              loaded
                ? "XAUUSD, AAPL or exchange:symbol"
                : "Waiting for Watcher…"
            }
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
            disabled={!loaded}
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
      {suggestions.length > 0 && (
        <div className="symbol-suggestions" aria-label="Symbol suggestions">
          {suggestions.map((item) => (
            <button
              key={item.symbol}
              type="button"
              onClick={() => {
                onSymbolChange(item.symbol);
                onCategoryChange(item.category);
              }}
            >
              <span>
                <strong>{item.name}</strong>
                <small>{item.symbol}</small>
              </span>
              <span>{item.category}</span>
            </button>
          ))}
        </div>
      )}
      {query && (
        <p className="note symbol-match" role="status">
          {match
            ? `Using ${match.symbol} · ${match.category}`
            : suggestions.length
              ? "Choose a suggested symbol, then Add & star."
              : query.includes(":")
                ? "Custom symbol: chart availability will be checked by TradingView."
                : "No saved match. Enter an exchange-qualified symbol such as NASDAQ:GOOGL."}
        </p>
      )}
      <p id="symbol-help" className="note symbol-help">
        Type a common ticker such as XAUUSD or AAPL, or enter exchange:symbol.
        Suggestions use preset feeds; choose a qualified symbol for a different
        provider.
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
