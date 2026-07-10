import { useEffect, useState, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { 
  getGetDeviceQueryKey, 
  getListDevicesQueryKey, 
  getGetDashboardStatsQueryKey, 
  getListAlertEventsQueryKey, 
  getListEventsQueryKey,
  getGetDeviceLatestMetricsQueryKey
} from '@workspace/api-client-react';

export function useWebSocket() {
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const wsRef = useRef<WebSocket | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    let reconnectTimeout: ReturnType<typeof setTimeout>;

    function connect() {
      setStatus('connecting');
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const token = localStorage.getItem('rmm_token');
      const tokenParam = token ? `?token=${encodeURIComponent(token)}` : '';
      const wsUrl = `${protocol}//${window.location.host}/api/ws${tokenParam}`;
      
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setStatus('connected');
      };

      ws.onmessage = (event) => {
        try {
          // Server broadcasts: { type, data: { ... }, timestamp }
          const message = JSON.parse(event.data);
          const { type, data } = message;

          if (type === 'device:status') {
            const deviceId = data?.deviceId;
            if (deviceId) {
              queryClient.invalidateQueries({ queryKey: getGetDeviceQueryKey(deviceId) });
              queryClient.invalidateQueries({ queryKey: getListDevicesQueryKey() });
              queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
            }
          } else if (type === 'metrics:update') {
            const deviceId = data?.deviceId;
            if (deviceId) {
              queryClient.invalidateQueries({ queryKey: getGetDeviceQueryKey(deviceId) });
              queryClient.invalidateQueries({ queryKey: getGetDeviceLatestMetricsQueryKey(deviceId) });
            }
          } else if (type === 'alert:fired') {
            queryClient.invalidateQueries({ queryKey: getListAlertEventsQueryKey() });
            queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
          } else if (type === 'event:new') {
            queryClient.invalidateQueries({ queryKey: getListEventsQueryKey() });
          }

        } catch (err) {
          console.error('WS parse error', err);
        }
      };

      ws.onclose = () => {
        setStatus('disconnected');
        reconnectTimeout = setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    return () => {
      clearTimeout(reconnectTimeout);
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [queryClient]);

  return { status };
}
