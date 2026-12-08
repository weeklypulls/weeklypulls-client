import { DownOutlined } from "@ant-design/icons";
import { App, Button, Dropdown, Tooltip } from "antd";
import { useMemo } from "react";

import { IIssue, IPull, IPullList } from "../../interfaces";
import { usePullLists, useCreatePull } from "../../queries";

interface IProps {
  issue: IIssue;
  pull: IPull | undefined;
}

// Adds an issue's series to a pull list. With one list it pulls in one
// click; with several it asks which list from a menu.
export default function PullButton({ issue, pull }: IProps) {
  const { message } = App.useApp();
  const pullListsQuery = usePullLists();
  const createPull = useCreatePull();
  const pullLists: IPullList[] = useMemo(() => pullListsQuery.data || [], [pullListsQuery.data]);

  if (pull) {
    const list = pullLists.find((p) => String(p.id) === String(pull.pull_list_id));
    return <>{list?.title || "--"}</>;
  }

  const seriesName = issue.volume.name || "this series";
  const pullInto = (list: IPullList) =>
    createPull.mutate(
      { pull_list_id: list.id, series_id: issue.volume.id },
      {
        onSuccess: () => message.success(`Pulled ${seriesName} into ${list.title}`),
        onError: () => message.error(`Couldn't pull ${seriesName}. Try again.`),
      }
    );

  if (!pullListsQuery.isLoading && pullLists.length === 0) {
    return (
      <Tooltip title="Create a pull list first (Pulls → Pull Lists)">
        <Button type="primary" disabled>
          Pull
        </Button>
      </Tooltip>
    );
  }

  if (pullLists.length === 1) {
    return (
      <Button
        type="primary"
        loading={createPull.isPending}
        onClick={() => pullInto(pullLists[0])}
        title={`Pull ${seriesName} into ${pullLists[0].title}`}
      >
        Pull
      </Button>
    );
  }

  return (
    <Dropdown
      trigger={["click"]}
      disabled={pullListsQuery.isLoading}
      menu={{
        items: pullLists.map((list) => ({ key: String(list.id), label: list.title })),
        onClick: ({ key }) => {
          const list = pullLists.find((p) => String(p.id) === key);
          if (list) pullInto(list);
        },
      }}
    >
      <Button type="primary" loading={createPull.isPending} title={`Pull ${seriesName} into…`}>
        Pull <DownOutlined />
      </Button>
    </Dropdown>
  );
}
