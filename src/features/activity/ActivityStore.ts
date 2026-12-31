import { StateStore } from 'syzygy-core-rn';
import { appendPage, createPage, createSyzygyTimestamp, LoadState } from 'syzygy-foundation-rn';
import type {
  NetworkClientProtocol,
  Page,
  SyzygyError,
  SyzygyTimestamp,
} from 'syzygy-foundation-rn';

import { getJson } from '../../network/api';

export interface ActivityItem {
  readonly id: string;
  readonly title: string;
  readonly createdAt: SyzygyTimestamp;
}

export interface ActivityState {
  readonly list: LoadState<Page<ActivityItem>>;
  /** True during pull to refresh, when the list keeps showing what it has. */
  readonly isRefreshing: boolean;
  /** Set when a refresh failed. The list that was there stays. */
  readonly refreshError?: SyzygyError;
}

const PAGE_SIZE = 20;
const INITIAL: ActivityState = { list: LoadState.loading(), isRefreshing: false };

function parseItem(json: Record<string, unknown>): ActivityItem {
  const { id, title, created_at: createdAt } = json;
  const time = Date.parse(String(createdAt));
  if (typeof id !== 'string' || typeof title !== 'string' || Number.isNaN(time)) {
    throw new TypeError('id, title and created_at are needed');
  }
  return { id, title, createdAt: createSyzygyTimestamp(time) };
}

function parsePage(json: Record<string, unknown>): Page<ActivityItem> {
  const { items, page, page_size: pageSize, total } = json;
  if (!Array.isArray(items) || [page, pageSize, total].some((n) => typeof n !== 'number')) {
    throw new TypeError('items, page, page_size and total are needed');
  }
  return createPage({
    items: items.map(parseItem),
    pageNumber: page as number,
    pageSize: pageSize as number,
    totalCount: total as number,
  });
}

/** The activity list, from `GET /items`, one page at a time. */
export class ActivityStore {
  readonly state = new StateStore<ActivityState, ActivityState>(INITIAL, (_, next) => next);
  /** Counts loads, so an answer that comes after `clear()` or a newer load is dropped. */
  private run = 0;
  private lastPage = 1;

  constructor(private readonly client: NetworkClientProtocol, private readonly baseUrl: string) {}

  /** Loads the first page. */
  readonly load = (): Promise<void> => {
    this.state.dispatch({ list: this.state.state.list.startLoading(), isRefreshing: false });
    return this.fetchPage(1);
  };

  /** Loads the first page again, for pull to refresh. */
  readonly refresh = (): Promise<void> => {
    this.state.dispatch({ ...this.state.state, isRefreshing: true });
    return this.fetchPage(1);
  };

  readonly loadNext = async (): Promise<void> => {
    const { list, isRefreshing } = this.state.state;
    if (list.status !== 'loaded' || isRefreshing || !list.value.hasNextPage) {
      return;
    }
    this.state.dispatch({ list: list.startLoading(), isRefreshing: false });
    await this.fetchPage(list.value.pageNumber + 1);
  };

  /** Asks again for the page that failed. */
  readonly retry = (): Promise<void> => {
    this.state.dispatch({ list: this.state.state.list.startLoading(), isRefreshing: false });
    return this.fetchPage(this.lastPage);
  };

  clear(): void {
    this.run += 1;
    this.state.dispatch(INITIAL);
  }

  /** Never rejects: a failure is part of the state. */
  private async fetchPage(page: number): Promise<void> {
    const run = ++this.run;
    this.lastPage = page;
    const url = `${this.baseUrl}/items?page=${page}&page_size=${PAGE_SIZE}`;
    let result: Page<ActivityItem> | undefined;
    let failure: SyzygyError | undefined;
    try {
      result = await getJson(this.client, url, parsePage);
    } catch (error) {
      failure = error as SyzygyError;
    }
    if (run !== this.run) {
      return;
    }
    const { list, isRefreshing } = this.state.state;
    if (result) {
      this.state.dispatch({ list: appendPage(list, result), isRefreshing: false });
    } else if (isRefreshing && list.value !== undefined) {
      this.state.dispatch({ list, isRefreshing: false, refreshError: failure });
    } else {
      this.state.dispatch({ list: list.fail(failure as SyzygyError), isRefreshing: false });
    }
  }
}
