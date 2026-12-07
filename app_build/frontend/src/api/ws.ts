import { getToken, type LiveEvent } from './client';

export type WsStatus = 'connecting' | 'open' | 'closed';

export function createWsClient(onEvent: (e: LiveEvent) => void, onStatus: (s: WsStatus) => void) {
  let ws: WebSocket | null = null;
  let stopped = false;
  const connect = () => {
    const tok = getToken();
    if (!tok) { onStatus('closed'); return; }
    onStatus('connecting');
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?token=${encodeURIComponent(tok)}`);
    ws.onopen = () => onStatus('open');
    ws.onmessage = (m) => { try { onEvent(JSON.parse(m.data)); } catch { /* ignore */ } };
    ws.onclose = () => { onStatus('closed'); if (!stopped) setTimeout(connect, 2000); };
  };
  connect();
  return () => { stopped = true; ws?.close(); };
}
