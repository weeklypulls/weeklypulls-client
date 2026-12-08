import { CheckOutlined, CloseOutlined } from "@ant-design/icons";
import { Button } from "antd";

import { IIssue } from "../../interfaces";
import { useMarkIssue } from "../../queries";

interface IProps {
  issue: IIssue;
  value: boolean;
}

// Toggles an issue between read and unread. The change shows immediately
// (see useMarkIssue), so there's no loading state to wait through.
export default function ReadButton({ issue, value }: IProps) {
  const markIssue = useMarkIssue();
  const pullId = issue.pull?.id;
  if (!pullId) return null;

  return (
    <Button
      className="action-button"
      size="small"
      icon={value ? <CloseOutlined /> : <CheckOutlined />}
      title={value ? "Mark unread" : "Mark read"}
      aria-label={value ? "Mark unread" : "Mark read"}
      onClick={() => markIssue.mutate({ pullId, issueId: issue.id, read: !value })}
    />
  );
}
