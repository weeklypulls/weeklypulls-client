import { Typography } from "antd";
import type { ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";

// The policy text lives in ./policies/*.md, adapted from the Basecamp
// open-source policies (CC BY 4.0) by deletion and name substitution only.

function text(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(text).join("");
  return "";
}

// Same slugs as GitHub, so the in-page table of contents links work.
function slug(children: ReactNode) {
  return text(children)
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

const components: Components = {
  h1: ({ children }) => <Typography.Title id={slug(children)}>{children}</Typography.Title>,
  h2: ({ children }) => (
    <Typography.Title level={3} id={slug(children)}>
      {children}
    </Typography.Title>
  ),
  h3: ({ children }) => (
    <Typography.Title level={4} id={slug(children)}>
      {children}
    </Typography.Title>
  ),
};

export default function PolicyPage({ markdown }: { markdown: string }) {
  return (
    <Typography style={{ maxWidth: 720, margin: "0 auto", padding: "24px 0 48px" }}>
      <Markdown components={components}>{markdown}</Markdown>
    </Typography>
  );
}
