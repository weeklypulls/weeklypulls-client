import { Alert, Modal, Popconfirm, Select, Table, Spin, Empty, Button } from "antd";
import { useCallback, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

import { apiErrorMessages } from "../../../apiErrors";
import { IIssue, IPullList } from "../../../interfaces";
import {
  usePull,
  useSeries,
  usePullLists,
  useUpdatePull,
  useDeletePull,
  useMarkAllRead,
} from "../../../queries";
import utils from "../../../utils";
import { buildIssueColumns } from "../../common/issueColumns";
import LoadingButton from "../../common/LoadingButton";
import PageSpace from "../../common/PageSpace";
import Title from "../../common/Title";

const COLUMNS = buildIssueColumns();

export default function PullsDetail() {
  const { pullId = "" } = useParams<{ pullId: string }>();
  const navigate = useNavigate();

  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isEditVisible, setIsEditVisible] = useState(false);
  const [editPullListId, setEditPullListId] = useState<number | undefined>(undefined);
  const pullQuery = usePull(pullId);
  const pullListsQuery = usePullLists();
  const seriesQuery = useSeries(pullQuery.data?.series_id);
  const updatePull = useUpdatePull();
  const deletePull = useDeletePull();
  const markAllRead = useMarkAllRead();

  const dataSource: IIssue[] = useMemo(() => {
    const pull = pullQuery.data;
    const series = seriesQuery.data;
    if (!pull || !series) return [];
    const readSet = new Set<string>((pull.read || []).map(String));
    return (series?.comics ?? []).map((comic: IIssue) => {
      return {
        ...comic,
        volume: {
          ...comic.volume,
          name: series.title || comic.volume.name,
        },
        pull: {
          id: String(pull.id),
          pulled: true,
          read: readSet.has(String(comic.id)),
          pull_list_id: String(pull.pull_list_id || ""),
        },
      } as IIssue;
    });
  }, [pullQuery.data, seriesQuery.data]);

  const onSave = useCallback(
    async (model: Record<string, unknown>) => {
      if (!pullId) return;
      await updatePull.mutateAsync({ pullId, data: model });
      setIsEditVisible(false);
    },
    [pullId, updatePull]
  );

  const onDelete = useCallback(async () => {
    if (!pullId) return;
    setDeleteError(null);
    try {
      await deletePull.mutateAsync(pullId);
    } catch (err) {
      setDeleteError(apiErrorMessages(err, "Couldn't remove this series.").join(" "));
      return;
    }
    // Go back where the user came from; with no in-app history (a direct
    // link or a new tab), going back would leave the app, so show the pulls.
    const historyIndex = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (historyIndex > 0) navigate(-1);
    else navigate("/pulls", { replace: true });
  }, [deletePull, pullId, navigate]);

  const openEdit = useCallback((pullListId: number) => {
    setEditPullListId(pullListId);
    setIsEditVisible(true);
  }, []);

  const closeEdit = useCallback(() => setIsEditVisible(false), []);
  const onEditOk = useCallback(
    () => onSave({ pull_list_id: editPullListId }),
    [onSave, editPullListId]
  );

  const pull = pullQuery.data;
  const series = seriesQuery.data;
  const allIssueIds = dataSource.map((i: IIssue) => i.id);
  const isAllRead = !!(
    pull?.read &&
    allIssueIds.length > 0 &&
    pull.read.length >= allIssueIds.length
  );
  const loadedPullId = pull?.id;
  const onMarkAllRead = useCallback(() => {
    if (!loadedPullId || isAllRead) return;
    markAllRead.mutate({ pullId: String(loadedPullId), issueIds: allIssueIds });
  }, [loadedPullId, isAllRead, markAllRead, allIssueIds]);

  if (pullQuery.isLoading || seriesQuery.isLoading) return <Spin size="large" />;
  if (!pull) return <Empty description="Pull not found" />;

  return (
    <PageSpace>
      <Title title={series?.title || ""}>
        <LoadingButton
          onClick={onMarkAllRead}
          disabled={isAllRead || !allIssueIds.length}
          loading={markAllRead.isPending}
        >
          {isAllRead ? "All Read" : "Mark All Read"}
        </LoadingButton>
        <Popconfirm
          title={`Remove ${series?.title || "this series"}?`}
          description="It comes off your pull list, along with which issues you've read."
          okText="Remove"
          okButtonProps={{ danger: true }}
          onConfirm={onDelete}
        >
          <Button danger>Delete</Button>
        </Popconfirm>
        <Button onClick={() => openEdit(Number(pull?.pull_list_id))}>Edit</Button>
      </Title>

      {deleteError && (
        <Alert
          type="error"
          showIcon
          title={deleteError}
          closable={{ onClose: () => setDeleteError(null) }}
        />
      )}

      <Modal open={isEditVisible} title={series?.title || ""} onCancel={closeEdit} onOk={onEditOk}>
        <label htmlFor="edit-pull-list" style={{ display: "block", marginBottom: 4 }}>
          Pull List
        </label>
        <Select<number>
          id="edit-pull-list"
          value={editPullListId}
          onChange={(val) => setEditPullListId(val)}
          style={{ width: "100%" }}
          options={(pullListsQuery.data || [])!.map((pl: IPullList) => ({
            label: pl.title,
            value: pl.id,
          }))}
        />
      </Modal>
      <Table
        columns={COLUMNS}
        dataSource={dataSource}
        loading={pullQuery.isLoading || seriesQuery.isLoading}
        pagination={{ pageSize: 50 }}
        rowClassName={utils.rowClassName}
        rowKey={(r) => r.id}
        size="small"
      />
    </PageSpace>
  );
}
