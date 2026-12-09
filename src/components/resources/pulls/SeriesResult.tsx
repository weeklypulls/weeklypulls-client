import { Popover, Space, Tag, Typography } from "antd";

import type { ISeriesResult } from "../../../interfaces";
import { CoverPreview } from "../../common/Images";

// Words ComicVine uses for collected editions, in a volume's name, summary
// or first issue's name ("Volume 1: ...", "Collects #1-6", "TPB").
const COLLECTED =
  /\b(collect(s|ed|ing)?|tpb|trade paperback|hardcover|omnibus|compendium|vol(ume)?\.?\s*\d)/i;

export function looksCollected(series: ISeriesResult): boolean {
  return [series.name, series.summary, series.first_issue?.name].some(
    (text) => !!text && COLLECTED.test(text)
  );
}

function issueLabel(issue: ISeriesResult["first_issue"]): string | null {
  if (!issue) return null;
  const number = issue.number ? `#${issue.number}` : "";
  return [number, issue.name].filter(Boolean).join(" ") || null;
}

export default function SeriesCover({ series }: { series: ISeriesResult }) {
  if (!series.image_small_url) return <div className="series-cover series-cover-empty" />;
  const img = <img className="series-cover" alt="" loading="lazy" src={series.image_small_url} />;
  if (!series.image_medium_url) return img;
  return (
    <Popover
      color="#000"
      placement="right"
      content={<CoverPreview src={series.image_medium_url} />}
    >
      {img}
    </Popover>
  );
}

export function SeriesDetails({ series }: { series: ISeriesResult }) {
  const first = issueLabel(series.first_issue);
  const meta = [series.start_year, series.publisher?.name].filter(Boolean).join(" • ");
  const name = series.site_url ? (
    <a href={series.site_url} target="_blank" rel="noopener noreferrer">
      {series.name}
    </a>
  ) : (
    series.name
  );
  return (
    <Space orientation="vertical" size={0} style={{ minWidth: 220 }}>
      <span>
        <strong>{name}</strong>
        {looksCollected(series) && (
          <Tag color="gold" style={{ marginLeft: 8 }}>
            Collected editions?
          </Tag>
        )}
      </span>
      {meta && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {meta}
        </Typography.Text>
      )}
      {series.summary && (
        <Typography.Paragraph
          type="secondary"
          ellipsis={{ rows: 2, tooltip: series.summary }}
          style={{ fontSize: 12, marginBottom: 0 }}
        >
          {series.summary}
        </Typography.Paragraph>
      )}
      {(first || series.latest_issue_date) && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {[
            first && `First: ${first}`,
            series.latest_issue_date && `Latest: ${series.latest_issue_date}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Typography.Text>
      )}
    </Space>
  );
}
