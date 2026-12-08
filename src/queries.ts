import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useContext } from "react";

import type { IPull, IPullList, IIssue, IWeekDetail } from "./interfaces";
import type { StoreApi } from "./store";
import { StoreContext } from "./storeContext";

// Mapping old cache durations to staleTime (ms)
const minutes = (m: number) => m * 60 * 1000;
const weeks = (w: number) => w * 7 * 24 * 60 * 1000;

// Adding, moving or removing a pull changes every list built from pulls:
// the pulls table, the unread issues on Home, and the weekly views.
function invalidatePullViews(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: ["pulls"] });
  qc.invalidateQueries({ queryKey: ["unread-issues"] });
  qc.invalidateQueries({ queryKey: ["week"] });
}

// Pull Lists
export function usePullLists() {
  const store = useContext<StoreApi>(StoreContext);
  return useQuery({
    queryKey: ["pull-lists"],
    queryFn: async () => {
      const response = await store.client.user.get("pull-lists/");
      return response.data as IPullList[];
    },
    staleTime: weeks(1),
  });
}

export function useCreatePullList() {
  const store = useContext<StoreApi>(StoreContext);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { title: string }) => {
      const response = await store.client.user.post("pull-lists/", data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pull-lists"] });
    },
  });
}

// Pulls
export interface PullsFilters {
  page?: number;
  limit?: number;
  search?: string;
  ordering?: string;
}

export function usePulls(filters: PullsFilters = {}) {
  const store = useContext<StoreApi>(StoreContext);
  return useQuery({
    queryKey: ["pulls", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.page) params.append("page", String(filters.page));
      if (filters.limit) params.append("limit", String(filters.limit));
      if (filters.search) params.append("search", filters.search);
      if (filters.ordering) params.append("ordering", filters.ordering);
      const qs = params.toString();
      const endpoint = qs ? `pulls/?${qs}` : "pulls/";
      const response = await store.client.user.get(endpoint);
      // DRF pagination envelope: { count, next, previous, results }
      return response.data as {
        count: number;
        next: string | null;
        previous: string | null;
        results: IPull[];
      };
    },
    staleTime: minutes(20),
  });
}

export function useCreatePull() {
  const store = useContext<StoreApi>(StoreContext);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { pull_list_id: number; series_id: string | number }) => {
      const resp = await store.client.user.post("pulls/", data);
      return resp.data;
    },
    onSuccess: () => invalidatePullViews(qc),
  });
}

// Mutation to mark read/unread replicating store.mark logic (simplified to READ only for now)
type IssuePage = { results?: IIssue[]; comics?: IIssue[] } | null | undefined;

// Flip one issue's read flag inside a cached list of issues (Unread Issues
// pages use `results`, weeks use `comics`).
function withIssueRead(page: IssuePage, issueId: string, read: boolean): IssuePage {
  if (!page) return page;
  const flip = (issues?: IIssue[]) =>
    issues?.map((i) => (i.id === issueId && i.pull ? { ...i, pull: { ...i.pull, read } } : i));
  return {
    ...page,
    ...(page.results ? { results: flip(page.results) } : {}),
    ...(page.comics ? { comics: flip(page.comics) } : {}),
  };
}

// Mark one issue read or unread. The checkbox flips immediately; if the
// request fails, every view goes back to what it showed before.
export function useMarkIssue() {
  const queryClient = useQueryClient();
  const store = useContext<StoreApi>(StoreContext);
  return useMutation({
    mutationFn: async ({ pullId, issueId, read }: MarkIssueVars) => {
      const action = read ? "mark_read" : "mark_unread";
      await store.client.user.post(`pulls/${pullId}/${action}/`, { issue_id: issueId });
    },
    onMutate: async ({ pullId, issueId, read }: MarkIssueVars) => {
      const keys = [["pull", pullId], ["unread-issues"], ["week"]];
      await Promise.all(keys.map((queryKey) => queryClient.cancelQueries({ queryKey })));
      const previous = keys.flatMap((queryKey) => queryClient.getQueriesData({ queryKey }));

      queryClient.setQueryData<{ read?: Array<string | number> } | null>(
        ["pull", pullId],
        (pull) => {
          if (!pull) return pull;
          const others = (pull.read ?? []).filter((id) => String(id) !== issueId);
          return { ...pull, read: read ? [...others, Number(issueId)] : others };
        }
      );
      queryClient.setQueriesData<IssuePage>({ queryKey: ["unread-issues"] }, (page) =>
        withIssueRead(page, issueId, read)
      );
      queryClient.setQueriesData<IssuePage>({ queryKey: ["week"] }, (page) =>
        withIssueRead(page, issueId, read)
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      ctx?.previous.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data));
    },
    onSettled: (_data, _err, { pullId }) => {
      queryClient.invalidateQueries({ queryKey: ["pull", pullId] });
      queryClient.invalidateQueries({ queryKey: ["unread-issues"] });
      queryClient.invalidateQueries({ queryKey: ["week"] });
    },
  });
}

type MarkIssueVars = { pullId: string; issueId: string; read: boolean };

// Mark all issues in a pull as read (batch patch of read array)
export function useMarkAllRead() {
  const qc = useQueryClient();
  const store = useContext<StoreApi>(StoreContext);
  return useMutation({
    mutationFn: async ({ pullId, issueIds }: { pullId: string; issueIds: string[] }) => {
      const resp = await store.client.user.patch(`pulls/${pullId}/`, { read: issueIds });
      return resp.data;
    },
    onMutate: async (vars) => {
      // Cancel relevant queries
      await qc.cancelQueries({ queryKey: ["pull", vars.pullId] });
      const previousPull = qc.getQueryData<{
        id: string | number;
        read: string[];
      } | null>(["pull", vars.pullId]);
      // Optimistically update single pull
      if (previousPull) {
        qc.setQueryData(["pull", vars.pullId], { ...previousPull, read: vars.issueIds });
      }
      return { previousPull };
    },
    onError: (_err, vars, ctx) => {
      if (ctx?.previousPull) qc.setQueryData(["pull", vars.pullId], ctx.previousPull);
    },
    onSettled: (_data, _err, vars) => {
      qc.invalidateQueries({ queryKey: ["pull", vars.pullId] });
      qc.invalidateQueries({ queryKey: ["unread-issues"] });
      qc.invalidateQueries({ queryKey: ["week"] });
    },
  });
}

// Single pull
export function usePull(pullId: string | undefined) {
  const store = useContext<StoreApi>(StoreContext);
  return useQuery({
    queryKey: ["pull", pullId],
    queryFn: async () => {
      if (!pullId) return null;
      const resp = await store.client.user.get(`pulls/${pullId}/`);
      return resp.data;
    },
    enabled: !!pullId,
    staleTime: minutes(20),
  });
}

export function useSeries(seriesId: string | number | undefined) {
  const store = useContext<StoreApi>(StoreContext);
  return useQuery({
    queryKey: ["series", seriesId],
    queryFn: async () => {
      if (!seriesId) return null;
      const resp = await store.client.user.get(`series/${seriesId}/`);
      return resp.data;
    },
    enabled: !!seriesId,
    staleTime: weeks(2),
  });
}

export interface SeriesSearchParams {
  q?: string;
  publisher?: string | number;
  year?: string | number;
  ordering?: string; // comma separated allowed fields (name,start_year)
  limit?: number;
  // Search ComicVine directly instead of the local cache - use when a
  // title isn't showing up because a *different* local match means the
  // empty-results fallback never kicks in.
  live?: boolean;
}

export function useSeriesSearch(params: SeriesSearchParams) {
  const store = useContext<StoreApi>(StoreContext);
  return useQuery({
    queryKey: ["series-search", params],
    queryFn: async () => {
      const search = new URLSearchParams();
      if (params.q) search.set("q", params.q);
      if (params.publisher) search.set("publisher", String(params.publisher));
      if (params.year) search.set("year", String(params.year));
      if (params.ordering) search.set("ordering", params.ordering);
      if (params.limit) search.set("limit", String(params.limit));
      if (params.live) search.set("live", "true");
      const qs = search.toString();
      const resp = await store.client.user.get(`series/${qs ? `?${qs}` : ""}`);
      return resp.data as {
        results: Array<{
          id: number;
          name: string;
          start_year?: number;
          issue_count: number;
          publisher?: { id: number; name: string } | null;
        }>;
      };
    },
    staleTime: minutes(10),
  });
}

export function useUpdatePull() {
  const store = useContext<StoreApi>(StoreContext);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ pullId, data }: { pullId: string; data: Record<string, unknown> }) => {
      const resp = await store.client.user.patch(`pulls/${pullId}/`, data);
      return resp.data;
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["pull", vars.pullId] });
      invalidatePullViews(qc);
    },
  });
}

export function useDeletePull() {
  const store = useContext<StoreApi>(StoreContext);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (pullId: string) => {
      try {
        await store.client.user.delete(`pulls/${pullId}/`);
      } catch (err) {
        // Already gone (deleted in another tab, or a repeated click): that's
        // the outcome the user asked for, so don't report it as a failure.
        if (!(isAxiosError(err) && err.response?.status === 404)) throw err;
      }
      return pullId;
    },
    onSuccess: (pullId) => {
      // The pull shows up on several pages; drop every cached view of it so
      // none of them keep listing a series the user just removed.
      qc.removeQueries({ queryKey: ["pull", pullId] });
      invalidatePullViews(qc);
    },
  });
}

// Week detail
export const WEEK_AUTO_FETCH_LIMIT = 20;

export function useWeek(weekId: string | undefined) {
  const store = useContext<StoreApi>(StoreContext);
  return useQuery({
    queryKey: ["week", weekId],
    queryFn: async () => {
      if (!weekId) return null;
      const resp = await store.client.user.get<IWeekDetail>(`weeks/${weekId}/`);
      return resp.data;
    },
    enabled: !!weekId,
    staleTime: minutes(20),
    // The server fetches a new week from ComicVine a batch per request and
    // says when it isn't done; keep asking (one request at a time) until it
    // is. The cap stops a ComicVine outage from looping forever; the page
    // offers a manual "Fetch more" after that.
    refetchInterval: (query) =>
      query.state.data?.priming?.complete === false &&
      query.state.dataUpdateCount < WEEK_AUTO_FETCH_LIMIT
        ? 500
        : false,
  });
}

export interface UnreadIssuesFilters {
  page?: number;
  limit?: number;
  search?: string;
  ordering?: string;
}

export function useUnreadIssues(filters: UnreadIssuesFilters) {
  const store = useContext<StoreApi>(StoreContext);
  return useQuery({
    queryKey: ["unread-issues", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.page) params.append("page", String(filters.page));
      if (filters.limit) params.append("limit", String(filters.limit));
      if (filters.search) params.append("search", filters.search);
      if (filters.ordering) params.append("ordering", filters.ordering);
      const qs = params.toString();
      const endpoint = qs ? `pulls/unread_issues/?${qs}` : "pulls/unread_issues/";
      const resp = await store.client.user.get(endpoint);
      // DRF pagination envelope: { count, next, previous, results }
      return resp.data as {
        count: number;
        next: string | null;
        previous: string | null;
        results: IIssue[];
      };
    },
    // short cache; original resource used 5 minute freshness
    staleTime: minutes(5),
  });
}
