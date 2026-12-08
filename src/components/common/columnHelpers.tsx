import { Tooltip } from "antd";
import DOMPurify from "dompurify";
import { Link } from "react-router-dom";

import Images from "./Images";
import type { IIssue } from "../../interfaces";

const COMICVINE_BASE = "https://comicvine.gamespot.com";

// ComicVine descriptions are user-edited HTML. DOMPurify strips anything
// executable; then relative links are pointed at ComicVine and opened in a
// new tab. Working on the sanitized fragment means the raw HTML is never
// parsed into a live element.
export function cleanComicVineHtml(html: string, base = COMICVINE_BASE): string {
  if (!html) return html;
  const fragment = DOMPurify.sanitize(html, { RETURN_DOM_FRAGMENT: true });
  // Null only where DOMPurify can't run (no DOM); show nothing rather than raw HTML.
  if (!fragment) return "";
  fragment.querySelectorAll("a[href]").forEach((a) => {
    const href = (a.getAttribute("href") || "").trim();
    if (!href) return;
    const hasProtocol = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(href);
    if (href.startsWith("//")) {
      a.setAttribute("href", "https:" + href);
    } else if (!hasProtocol && !href.startsWith("#")) {
      a.setAttribute("href", href.startsWith("/") ? base + href : base + "/" + href);
    }
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer");
  });
  const container = document.createElement("div");
  container.appendChild(fragment);
  return container.innerHTML;
}

// Renders a cover cell given one or more URLs. Returns null if empty.
export function renderCoverFromUrls<T>(
  getUrls: (record: T) => string[] | string | undefined | null
) {
  return function CoverCell(_text: unknown, record: T) {
    const urls = getUrls(record);
    const arr = Array.isArray(urls) ? urls : urls ? [urls] : [];
    if (!arr.length) return null;
    return <Images images={arr} />;
  };
}

// Renders a two-line title block with optional external link directly from an IIssue.
// primary: bold line (issue.title); secondary: issue.name; href: issue.site_url; tooltip: issue.description
export function renderTitleBlock(_text: unknown, issue: IIssue) {
  const content = (
    <>
      <strong>{issue.title}</strong>
      {issue.name ? (
        <>
          <br />
          <small>{issue.name}</small>
        </>
      ) : null}
    </>
  );

  // Wrap with anchor if external link exists
  const linked = issue.site_url ? (
    <a href={issue.site_url} target="_blank" rel="noopener noreferrer">
      {content}
    </a>
  ) : (
    content
  );

  // Wrap with Popover when description HTML is available
  if (issue.description) {
    const html = cleanComicVineHtml(issue.description);
    return <Tooltip title={<div dangerouslySetInnerHTML={{ __html: html }} />}>{linked}</Tooltip>;
  }

  return linked;
}

// Link to a week detail page if an ISO-like date string is provided; otherwise "--".
export function renderWeekLinkFromISO<T>(getDate: (record: T) => string | undefined | null) {
  return function WeekLink(_text: unknown, record: T) {
    const iso = (getDate(record) || "").slice(0, 10);
    if (!iso) return "--";
    return <Link to={`/weeks/${iso}`}>{iso}</Link>;
  };
}

// Pull link renderer: shows "Title (Year)" linking to the pull when available.
export function renderPullLink<T>(
  get: (record: T) => {
    pull_id?: string | number | null;
    title?: string;
    year?: string | number | null;
  }
) {
  return function PullLink(_text: unknown, record: T) {
    const { pull_id, title, year } = get(record);
    if (!pull_id) return "--";
    const yr = year ? ` (${year})` : "";
    return <Link to={`/pulls/${String(pull_id)}`}>{`${title || "Series"}${yr}`}</Link>;
  };
}
