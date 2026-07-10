import { useAuth } from '@/hooks/use-auth';
import { useWebSocket } from '@/hooks/use-websocket';
import { Bell, Wifi, WifiOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function Header() {
  const { user } = useAuth();
  const { status } = useWebSocket();

  return (
    <header className="h-16 shrink-0 border-b border-border bg-card flex items-center justify-between px-6">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-sm font-medium">
          <span className="text-muted-foreground">Status da Conexão:</span>
          {status === 'connected' ? (
            <Badge variant="success" className="gap-1 rounded-sm uppercase tracking-wider text-[10px]">
              <Wifi className="w-3 h-3" /> Online
            </Badge>
          ) : status === 'connecting' ? (
            <Badge variant="warning" className="gap-1 rounded-sm uppercase tracking-wider text-[10px]">
              <Wifi className="w-3 h-3 animate-pulse" /> Conectando...
            </Badge>
          ) : (
            <Badge variant="destructive" className="gap-1 rounded-sm uppercase tracking-wider text-[10px]">
              <WifiOff className="w-3 h-3" /> Offline
            </Badge>
          )}
        </div>
      </div>
      
      <div className="flex items-center gap-4">
        <button className="text-muted-foreground hover:text-foreground relative">
          <Bell className="w-5 h-5" />
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-destructive border border-background"></span>
          </span>
        </button>
        
        <div className="h-8 w-px bg-border mx-2" />
        
        <div className="flex flex-col items-end text-sm">
          <span className="font-semibold">{user?.name}</span>
          <span className="text-xs text-muted-foreground uppercase tracking-wider">{user?.role}</span>
        </div>
      </div>
    </header>
  );
}
