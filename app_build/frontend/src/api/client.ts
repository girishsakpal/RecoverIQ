export interface User { id: number; username: string; role: 'agent' | 'manager' | 'executive' }
export interface Case {
  id: number; account_id: string; borrower_name: string; phone: string; pin_code: string; loan_type: string;
  overdue_amount: number; missed_emis: number; dpd: number; status: string; score: number; reasons: string;
  channel: 'field' | 'digital'; agent_id: number | null; agent?: string | null; lat: number; lng: number;
}
export interface CaseDetail {
  case: Case;
  notes: { id: number; text: string; sentiment: string; ts: number }[];
  visits: { id: number; lat: number; lng: number; outcome: string; ts: number }[];
  comms: { id: number; channel: string; msg: string; ts: number }[];
  payments: { id: number; txn_ref: string; amount: number; status: string }[];
  promises: { id: number; amount: number; due: string; status: string }[];
  next_best_action: { action: string; why: string; human_review: boolean };
  audit: { id: number; user: string; role?: string; action: string; detail: string; ts: number }[];
  pay_link: string;
}
export interface Dashboard {
  total: number; outstanding: number; collected: number; collection_rate: number; promise_fulfilment: number | null;
  ageing: Record<string, number>; agents: { username: string; cases: number; visits: number }[];
  field_activity: { case_id: number; lat: number; lng: number; outcome: string; ts: number }[]; simulated: boolean;
  cost: number; cost_per_recovery: number | null; visit_cost?: number; msg_cost?: number;
}
export interface AuditRow { id: number; user: string; role?: string; action: string; case_id: number | null; detail: string; ts: number }
export interface PayInfo { name: string; amount: number; status: string; payments: { txn_ref: string; amount: number; status: string }[] }
export interface LiveEvent { type: string; case_id: number | null; detail: string; ts: number }

let token = sessionStorage.getItem('riq_token') ?? '';
export const setToken = (t: string) => {
  token = t;
  if (t) sessionStorage.setItem('riq_token', t); else sessionStorage.removeItem('riq_token');
};
export const hasToken = () => !!token;
export const getToken = () => token;

async function req<T>(method: string, url: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  const r = await fetch(url, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({ detail: r.statusText }));
    throw new Error(typeof e.detail === 'string' ? e.detail : Array.isArray(e.detail) ? e.detail.map((d: { msg: string }) => d.msg).join('; ') : `Request failed (${r.status})`);
  }
  return r.json();
}

export const api = {
  login: (username: string, password: string) => req<{ token: string; user: User }>('POST', '/api/login', { username, password }),
  me: () => req<User>('GET', '/api/me'),
  cases: () => req<Case[]>('GET', '/api/cases'),
  detail: (id: number) => req<CaseDetail>('GET', `/api/cases/${id}`),
  agents: () => req<{ id: number; username: string; pin_code: string }[]>('GET', '/api/agents'),
  importCsv: (f: File) => { const fd = new FormData(); fd.append('file', f); return req<{ new: number; updated: number; errors: string[] }>('POST', '/api/cases/import', fd); },
  loadSample: () => req<{ new: number; updated: number; errors: string[] }>('POST', '/api/cases/load-sample'),
  score: () => req<{ scored: number }>('POST', '/api/score'),
  allocate: () => req<{ allocated: number }>('POST', '/api/allocate'),
  checkPromises: () => req<{ flagged: number }>('POST', '/api/promises/check'),
  note: (id: number, text: string, dispute: boolean, ts?: number) => req('POST', `/api/cases/${id}/notes`, { text, dispute, ts }),
  extract: (id: number, text: string) => req<{ amount: number | null; due: string | null; reason: string | null }>('POST', `/api/cases/${id}/extract`, { text }),
  checkin: (id: number, lat: number, lng: number, outcome: string, ts?: number) => req('POST', `/api/cases/${id}/checkin`, { lat, lng, outcome, ts }),
  promise: (id: number, amount: number, due: string, ts?: number) => req('POST', `/api/cases/${id}/promise`, { amount, due, ts }),
  remind: (id: number, channel: string) => req<{ message: string }>('POST', `/api/cases/${id}/remind`, { channel }),
  assign: (id: number, agent_id: number) => req('POST', `/api/cases/${id}/assign`, { agent_id }),
  confirm: (ref: string) => req('POST', `/api/payments/${ref}/confirm`),
  dashboard: (visitCost?: number, msgCost?: number) => {
    const q = new URLSearchParams();
    if (visitCost !== undefined) q.set('visit_cost', String(visitCost));
    if (msgCost !== undefined) q.set('msg_cost', String(msgCost));
    const qs = q.toString();
    return req<Dashboard>('GET', `/api/dashboard${qs ? `?${qs}` : ''}`);
  },
  audit: () => req<AuditRow[]>('GET', '/api/audit'),
  sentiment: () => req<Record<string, Record<string, number>>>('GET', '/api/sentiment'),
  payInfo: (cid: string, t: string) => req<PayInfo>('GET', `/api/pay/${cid}/${t}`),
  payStart: (cid: string, t: string, amount: number) => req<{ txn_ref: string }>('POST', `/api/pay/${cid}/${t}`, { amount }),
};
