import type { ColumnsType } from "antd/es/table";

import {
  renderCoverFromUrls,
  renderTitleBlock,
  renderPullLink,
  renderWeekLinkFromISO,
} from "./columnHelpers";
import ReadButton from "./ReadButton";
import { IIssue } from "../../interfaces";

type IssueColumnsOptions = {
  includePull?: boolean; // default false
};

export function buildIssueColumns(options: IssueColumnsOptions = {}): ColumnsType<IIssue> {
  const { includePull = false } = options;

  const coverUrls = (r: IIssue) => r.images;
  const pullLink = (r: IIssue) => ({
    pull_id: r.pull?.id,
    title: r.volume?.name,
    year: r.volume?.start_year,
  });
  const date = (r: IIssue) => r.date;

  const read: ColumnsType<IIssue>[number] = {
    dataIndex: "read",
    key: "read",
    title: "Read",
    width: 48,
    render: (_: unknown, record: IIssue) => (
      <ReadButton issue={record} value={record.pull?.read ?? false} />
    ),
  };
  const cover: ColumnsType<IIssue>[number] = {
    dataIndex: "cover",
    key: "cover",
    title: "Cover",
    width: 80,
    render: renderCoverFromUrls(coverUrls),
  };
  const title: ColumnsType<IIssue>[number] = {
    dataIndex: "title",
    key: "title",
    title: "Title",
    render: renderTitleBlock,
  };
  const pull: ColumnsType<IIssue>[number] = {
    dataIndex: "pull",
    key: "pull",
    title: "Pull",
    render: renderPullLink(pullLink),
  };
  const dateCol: ColumnsType<IIssue>[number] = {
    dataIndex: "date",
    key: "date",
    title: "Date",
    sorter: true,
    width: 100,
    render: renderWeekLinkFromISO(date),
  };

  // Across pulls (Unread Issues), lead with when and which series; within one
  // pull the series is implied, so the cover and title come first.
  const cols: ColumnsType<IIssue> = includePull
    ? [read, dateCol, pull, cover, title]
    : [read, cover, title, dateCol];

  return cols;
}
