import type { LiveEvent } from './client';

export type WsStatus = 'connecting' | 'open' | 'closed';

export function createWsClient(onEvent: (e: LiveEvent) => void, onStatus: (s: WsStatus) => void) {
  let ws: WebSocket | null = null;
  let stopped = false;
  const connect = () => {
    onStatus('connecting');
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => onStatus('open');
    ws.onmessage = (m) => { try { onEvent(JSON.parse(m.data)); } catch { /* ignore */ } };
    ws.onclose = () => { onStatus('closed'); if (!stopped) setTimeout(connect, 2000); };
  };
  connect();
  return () => { stopped = true; ws?.close(); };
}
