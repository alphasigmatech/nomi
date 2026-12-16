export const researchTags = [
  "Technical",
  "Fundamental",
  "Economic Event",
  "Market Outlook",
  "Signal",
  "Replay",
  "News",
] as const;

export function ResearchTags({ tags = [] }: { tags?: string[] }) {
  return (
    <span className="research-tags">
      {researchTags
        .filter((tag) => tags.includes(tag))
        .map((tag) => (
          <span key={tag} data-tag={tag}>
            {tag}
          </span>
        ))}
    </span>
  );
}
