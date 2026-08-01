export const OFFLINE_MUTATION_QUEUED_EVENT = 'adzona:offline-mutation-queued';
export const OFFLINE_MUTATION_REPLAYED_EVENT = 'adzona:offline-mutation-replayed';
export const OFFLINE_MUTATION_REJECTED_EVENT = 'adzona:offline-mutation-rejected';

const DATABASE_NAME = 'adzona-offline-mutations';
const DATABASE_VERSION = 1;
const STORE_NAME = 'requests';

export interface QueuedMutationResult {
  readonly queued: true;
  readonly status: 'queued';
  readonly queueId: number;
  readonly accountScope: string;
}

export interface StoredMutation {
  id?: number;
  accountScope: string;
  endpoint: string;
  method: string;
  headers: [string, string][];
  body: string | null;
  createdAt: string;
}

export function isQueuedMutationResult(value: unknown): value is QueuedMutationResult {
  return Boolean(value && typeof value === 'object' && (value as QueuedMutationResult).queued === true);
}

export function isNetworkFailure(error: unknown): boolean {
  return error instanceof TypeError;
}

function hasSensitiveField(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  return Object.entries(value as Record<string, unknown>).some(([key, child]) =>
    /password|credential|secret/i.test(key) || hasSensitiveField(child));
}

export function isQueueExcluded(endpoint: string, body?: BodyInit | null): boolean {
  const path = endpoint.split('?')[0].toLowerCase();
  if (path.startsWith('/auth/') || path.includes('/password') || path === '/admin/operational-data/import') {
    return true;
  }
  // Creating an account necessarily includes its initial password.
  if (path === '/clients' || path === '/members') return true;
  if (typeof body !== 'string' || !body) return body != null;
  try {
    return hasSensitiveField(JSON.parse(body));
  } catch {
    return /password|credential|secret/i.test(body);
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onerror = () => reject(request.error);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
        store.createIndex('accountScope', 'accountScope', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionComplete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

export async function enqueueMutation(mutation: StoredMutation): Promise<QueuedMutationResult> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const complete = transactionComplete(transaction);
    const id = await requestResult(transaction.objectStore(STORE_NAME).add(mutation)) as number;
    await complete;
    const result: QueuedMutationResult = {
      queued: true,
      status: 'queued',
      queueId: id,
      accountScope: mutation.accountScope,
    };
    window.dispatchEvent(new CustomEvent(OFFLINE_MUTATION_QUEUED_EVENT, { detail: result }));
    return result;
  } finally {
    database.close();
  }
}

export async function getAccountMutations(accountScope: string): Promise<StoredMutation[]> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const index = transaction.objectStore(STORE_NAME).index('accountScope');
    const records = await requestResult(index.getAll(IDBKeyRange.only(accountScope))) as StoredMutation[];
    return records.sort((left, right) => (left.id ?? 0) - (right.id ?? 0));
  } finally {
    database.close();
  }
}

export async function removeMutation(id: number): Promise<void> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const complete = transactionComplete(transaction);
    await requestResult(transaction.objectStore(STORE_NAME).delete(id));
    await complete;
  } finally {
    database.close();
  }
}
