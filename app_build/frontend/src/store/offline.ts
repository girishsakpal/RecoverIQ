import { api, type Case, type CaseDetail, type User } from '../api/client';

export type Job = { id: number; t: number } & (
  | { kind: 'note'; text: string; dispute: boolean }
  | { kind: 'checkin'; lat: number; lng: number; outcome: string }
  | { kind: 'promise'; amount: number; due: string }
);
export type JobIn = Job extends infer J ? (J extends unknown ? Omit<J, 't'> : never) : never;

const QK = 'riq_queue';
const read = <T>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full */ } };

export const cacheCases = (c: Case[]) => write('riq_cases', c);
export const cachedCases = () => read<Case[]>('riq_cases', []);
export const cacheDetail = (id: number, d: CaseDetail) => write(`riq_case_${id}`, d);
export const cachedDetail = (id: number) => read<CaseDetail | null>(`riq_case_${id}`, null);
export const cacheUser = (u: User | null) => write('riq_user', u);
export const cachedUser = () => read<User | null>('riq_user', null);
export const queued = () => read<Job[]>(QK, []).length;

const run = (j: Job) =>
  j.kind === 'note' ? api.note(j.id, j.text, j.dispute, j.t / 1000)
  : j.kind === 'checkin' ? api.checkin(j.id, j.lat, j.lng, j.outcome, j.t / 1000)
  : api.promise(j.id, j.amount, j.due, j.t / 1000);

export function validateJob(j: JobIn): string | null {
  if (j.kind === 'note') {
    if (!j.text.trim() && !j.dispute) return 'Enter a borrower note or mark dispute before saving.';
  } else if (j.kind === 'checkin') {
    if (!Number.isFinite(j.lat) || !Number.isFinite(j.lng)) return 'Valid GPS coordinates are required for check-in.';
  } else if (j.kind === 'promise') {
    if (!Number.isFinite(j.amount) || j.amount <= 0) return 'Enter a promise amount greater than 0.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(j.due)) return 'Select a valid promise due date (YYYY-MM-DD).';
  }
  return null;
}

/** Send now if online; if the network is down, keep it on the device (original timestamp preserved). */
export async function submit(j: JobIn): Promise<'sent' | 'queued'> {
  const err = validateJob(j);
  if (err) throw new Error(err);
  const job = { ...j, t: Date.now() } as Job;
  if (navigator.onLine) {
    try { await run(job); return 'sent'; } catch (e) { if (!(e instanceof TypeError)) throw e; }
  }
  write(QK, [...read<Job[]>(QK, []), job]);
  return 'queued';
}

export const queuedJobs = (caseId?: number) => {
  const all = read<Job[]>(QK, []);
  return caseId === undefined ? all : all.filter((j) => j.id === caseId);
};

let flushing = false;
export async function flush() {
  if (flushing) return { sent: 0, dropped: 0, errors: [] as string[] };
  flushing = true;
  let sent = 0, dropped = 0;
  const errors: string[] = [];
  try {
    const q = read<Job[]>(QK, []);
    const rest: Job[] = [];
    for (let i = 0; i < q.length; i++) {
      try { await run(q[i]); sent++; } catch (e) {
        if (e instanceof TypeError) { rest.push(...q.slice(i)); break; }
        dropped++; // server rejected it (e.g. case reassigned); do not retry forever
        errors.push((e as Error).message || 'Rejected by server');
      }
    }
    write(QK, [...rest, ...read<Job[]>(QK, []).slice(q.length)]);
  } finally { flushing = false; }
  return { sent, dropped, errors };
}
