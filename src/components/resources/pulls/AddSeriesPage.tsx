import { Button, Form, Input, Select, Table } from "antd";
import type { TableProps } from "antd";
import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import SeriesCover, { SeriesDetails } from "./SeriesResult";
import type { IPullList, ISeriesResult } from "../../../interfaces";
import { useSeriesSearch, useCreatePull, usePullLists, SeriesSearchParams } from "../../../queries";
import ButtonLink from "../../common/ButtonLink";
import PageSpace from "../../common/PageSpace";
import Title from "../../common/Title";

interface SearchFormValues {
  q?: string;
  publisher?: number;
  year?: number;
  ordering?: string;
}

export default function AddSeriesPage() {
  const [params, setParams] = useState<SeriesSearchParams>({ limit: 50, ordering: "name" });
  const searchQuery = useSeriesSearch(params);
  const createPull = useCreatePull();
  const pullListsQuery = usePullLists();
  const navigate = useNavigate();

  const pullListOptions = useMemo(
    () =>
      (pullListsQuery.data || []).map((pl: IPullList) => ({
        label: pl.title,
        value: pl.id,
      })),
    [pullListsQuery.data]
  );
  const [chosenPullList, setSelectedPullList] = useState<number | undefined>();
  // Until one is chosen, use the first list. (Picking it as the initial
  // state didn't work: the lists usually haven't loaded on first render.)
  const selectedPullList = chosenPullList ?? pullListOptions[0]?.value;

  const addingId = createPull.isPending ? createPull.variables?.series_id : undefined;

  const columns = useMemo(() => {
    return [
      {
        title: "Cover",
        key: "cover",
        width: 64,
        render: (_: unknown, record: ISeriesResult) => <SeriesCover series={record} />,
      },
      {
        title: "Series",
        dataIndex: "name",
        key: "name",
        render: (_: unknown, record: ISeriesResult) => <SeriesDetails series={record} />,
        sorter: (a: ISeriesResult, b: ISeriesResult) => a.name.localeCompare(b.name),
      },
      {
        title: "Issues",
        dataIndex: "issue_count",
        key: "issue_count",
        width: 80,
        sorter: (a: ISeriesResult, b: ISeriesResult) => a.issue_count - b.issue_count,
      },
      {
        title: "",
        key: "action",
        width: 110,
        render: (_: unknown, record: ISeriesResult) =>
          record.pull_id ? (
            <ButtonLink size="small" to={`/pulls/${record.pull_id}`}>
              Pulled
            </ButtonLink>
          ) : (
            <Button
              size="small"
              type="primary"
              loading={addingId === record.id}
              disabled={createPull.isPending && addingId !== record.id}
              onClick={() => {
                if (!selectedPullList) return;
                createPull.mutate(
                  { pull_list_id: selectedPullList, series_id: record.id },
                  // Straight to the new pull: its issues are loaded when it's
                  // created, so there's something to see there.
                  { onSuccess: (pull) => navigate(`/pulls/${pull.id}`) }
                );
              }}
            >
              {addingId === record.id ? "Adding…" : "Add"}
            </Button>
          ),
      },
    ] as TableProps<ISeriesResult>["columns"];
  }, [addingId, createPull, selectedPullList, navigate]);

  const [form] = Form.useForm<SearchFormValues>();

  const onSearch = useCallback((values: SearchFormValues, live?: boolean) => {
    const next: SeriesSearchParams = {
      limit: 50,
      ordering: values.ordering || "name",
    };
    if (values.q) next.q = values.q.trim();
    if (values.publisher) next.publisher = values.publisher;
    if (values.year) next.year = values.year;
    if (live) next.live = true;
    setParams(next);
  }, []);

  return (
    <PageSpace>
      <Title title="Add Series">
        <Select<number>
          placeholder="Pull List"
          style={{ width: 180 }}
          options={pullListOptions}
          value={selectedPullList}
          onChange={(val) => setSelectedPullList(val)}
        />
      </Title>
      <Form
        form={form}
        layout="inline"
        onFinish={(values) => onSearch(values)}
        style={{ marginBottom: 16 }}
      >
        <Form.Item name="q" label="Title">
          <Input allowClear placeholder="Search title or ID" style={{ width: 220 }} />
        </Form.Item>
        <Form.Item name="publisher" label="Publisher">
          <Input placeholder="ID" style={{ width: 120 }} />
        </Form.Item>
        <Form.Item name="year" label="Year">
          <Input placeholder="e.g. 2018" style={{ width: 100 }} />
        </Form.Item>
        <Form.Item name="ordering" initialValue="name" label="Order">
          <Select
            style={{ width: 140 }}
            options={[
              { value: "name", label: "Name" },
              { value: "-name", label: "Name (desc)" },
              { value: "start_year", label: "Year" },
              { value: "-start_year", label: "Year (desc)" },
            ]}
          />
        </Form.Item>
        <Form.Item>
          <Button htmlType="submit" type="primary" loading={searchQuery.isLoading && !params.live}>
            Search
          </Button>
        </Form.Item>
        <Form.Item>
          <Button
            loading={searchQuery.isLoading && !!params.live}
            onClick={() => onSearch(form.getFieldsValue(), true)}
          >
            Search ComicVine directly
          </Button>
        </Form.Item>
      </Form>

      <Table<ISeriesResult>
        rowKey="id"
        columns={columns}
        dataSource={(searchQuery.data?.results || []) as ISeriesResult[]}
        loading={searchQuery.isLoading}
        pagination={false}
        size="small"
        locale={{
          emptyText: params.q
            ? params.live
              ? "No results on ComicVine"
              : "No cached results - try “Search ComicVine directly”"
            : "Enter search terms",
        }}
      />
    </PageSpace>
  );
}
