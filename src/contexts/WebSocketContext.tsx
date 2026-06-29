import { createContext, useContext, useEffect, useRef, useState, useCallback, ReactNode } from 'react';

// ═══════════════════════════════════════════════════════════════
//  WebSocket Context — Real-time updates for all portal pages
//  Connects to kamailio-api-server.js WebSocket endpoint
// ═══════════════════════════════════════════════════════════════

export type WsChannel =
  | 'gateway:servers'
  | 'gateway:clients'
  | 'portlinks:update'
  | 'subscribers:update'
  | 'optimization:carriers'
  | 'all';

export interface WsMessage {
  type: string;
  data: any;
  timestamp: string;
}

interface WebSocketContextType {
  /** Current connection status */
  status: 'connecting' | 'connected' | 'disconnected' | 'error';
  /** Whether WebSocket is actively connected */
  isConnected: boolean;
  /** Number of reconnect attempts */
  reconnectCount: number;
  /** Last message received */
  lastMessage: WsMessage | null;
  /** Send a message to the server */
  send: (msg: object) => void;
  /** Subscribe to specific channels */
  subscribe: (channels: WsChannel[]) => void;
  /** Register a listener for a specific message type */
  on: (type: string, handler: (data: any) => void) => () => void;
  /** Force reconnect */
  reconnect: () => void;
}

const WebSocketContext = createContext<WebSocketContextType | undefined>(undefined);

// Determine WebSocket URL from API_BASE
function getWsUrl(): string {
  if (typeof window === 'undefined') return '';
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  if (import.meta.env.DEV) {
    return 'ws://127.0.0.1:3001';
  }
  return `${proto}//${window.location.host}`;
}

const RECONNECT_DELAYS = [1000, 2000, 3000, 5000, 8000, 15000]; // backoff
const PING_INTERVAL = 30000;

export function WebSocketProvider({ children }: { children: ReactNode }) {
  const wsRef = useRef<WebSocket | null>(null);
  const listenersRef = useRef<Map<string, Set<(data: any) => void>>>(new Map());
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectCountRef = useRef(0);

  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected');
  const [lastMessage, setLastMessage] = useState<WsMessage | null>(null);
  const [reconnectCount, setReconnectCount] = useState(0);

  // Notify listeners of a message type
  const notify = useCallback((type: string, data: any) => {
    const handlers = listenersRef.current.get(type);
    if (handlers) {
      for (const fn of handlers) fn(data);
    }
    // Also notify 'all' listeners
    const allHandlers = listenersRef.current.get('*');
    if (allHandlers) {
      for (const fn of allHandlers) fn({ type, data });
    }
  }, []);

  // Connect WebSocket
  const connect = useCallback(() => {
    // Close existing connection if any
    if (wsRef.current) {
      try { wsRef.current.close(); } catch {}
      wsRef.current = null;
    }

    // Clear timers
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (pingTimerRef.current) {
      clearInterval(pingTimerRef.current);
      pingTimerRef.current = null;
    }

    setStatus('connecting');

    const url = getWsUrl();
    if (!url) return;

    try {
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('[WS] Connected');
        setStatus('connected');
        reconnectCountRef.current = 0;
        setReconnectCount(0);

        // Start ping keepalive
        pingTimerRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, PING_INTERVAL);
      };

      ws.onmessage = (event) => {
        try {
          const msg: WsMessage = JSON.parse(event.data);
          setLastMessage(msg);
          notify(msg.type, msg.data);
        } catch {}
      };

      ws.onclose = (event) => {
        console.log(`[WS] Disconnected (code: ${event.code})`);
        setStatus('disconnected');
        wsRef.current = null;
        // Notify listeners that connection was lost
        notify('connection:lost', { code: event.code });

        if (pingTimerRef.current) {
          clearInterval(pingTimerRef.current);
          pingTimerRef.current = null;
        }

        // Auto-reconnect with backoff (don't reconnect if intentionally closed)
        if (event.code !== 1000 && event.code !== 1001) {
          scheduleReconnect();
        }
      };

      ws.onerror = () => {
        console.error('[WS] Connection error');
        setStatus('error');
      };
    } catch (err) {
      console.error('[WS] Failed to connect:', err);
      setStatus('error');
      scheduleReconnect();
    }
  }, [notify]);

  // Schedule reconnect with exponential backoff
  const scheduleReconnect = useCallback(() => {
    if (reconnectTimerRef.current) return; // already scheduled
    const attempt = reconnectCountRef.current;
    const delay = RECONNECT_DELAYS[Math.min(attempt, RECONNECT_DELAYS.length - 1)];
    console.log(`[WS] Reconnecting in ${delay}ms (attempt ${attempt + 1})`);
    reconnectTimerRef.current = setTimeout(() => {
      reconnectTimerRef.current = null;
      reconnectCountRef.current++;
      setReconnectCount(reconnectCountRef.current);
      connect();
    }, delay);
  }, [connect]);

  // Send message
  const send = useCallback((msg: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  // Subscribe to channels
  const subscribe = useCallback((channels: WsChannel[]) => {
    send({ type: 'subscribe', channels });
  }, [send]);

  // Register listener
  const on = useCallback((type: string, handler: (data: any) => void) => {
    if (!listenersRef.current.has(type)) {
      listenersRef.current.set(type, new Set());
    }
    listenersRef.current.get(type)!.add(handler);
    return () => {
      listenersRef.current.get(type)?.delete(handler);
    };
  }, []);

  // Force reconnect
  const reconnect = useCallback(() => {
    reconnectCountRef.current = 0;
    setReconnectCount(0);
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    connect();
  }, [connect]);

  // Connect on mount
  useEffect(() => {
    connect();
    return () => {
      // Cleanup on unmount
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (pingTimerRef.current) clearInterval(pingTimerRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null; // prevent reconnect on unmount
        try { wsRef.current.close(1000, 'Component unmounting'); } catch {}
      }
    };
  }, [connect]);

  const value: WebSocketContextType = {
    status,
    isConnected: status === 'connected',
    reconnectCount,
    lastMessage,
    send,
    subscribe,
    on,
    reconnect,
  };

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  const c = useContext(WebSocketContext);
  if (!c) throw new Error('useWebSocket must be used within WebSocketProvider');
  return c;
}

/**
 * Hook to subscribe to a specific WebSocket message type with auto-cleanup.
 * Returns the latest data for that message type.
 */
export function useWsData<T = any>(type: string, fallback: T): T {
  const { on } = useWebSocket();
  const [data, setData] = useState<T>(fallback);

  useEffect(() => {
    const unsub = on(type, (newData: T) => setData(newData));
    return unsub;
  }, [type, on]);

  return data;
}
