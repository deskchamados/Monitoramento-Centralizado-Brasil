import { Link, useLocation } from 'wouter';
import { LayoutDashboard, Server, ShieldAlert, Activity, ClipboardList, Settings, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Dispositivos', href: '/dispositivos', icon: Server },
  { name: 'Alertas', href: '/alertas', icon: ShieldAlert },
  { name: 'Eventos', href: '/eventos', icon: Activity },
  { name: 'Auditoria', href: '/auditoria', icon: ClipboardList },
  { name: 'Configurações', href: '/configuracoes', icon: Settings },
];

export function Sidebar() {
  const [location] = useLocation();
  const { logout } = useAuth();

  return (
    <div className="flex h-full w-64 flex-col bg-sidebar border-r border-sidebar-border">
      <div className="flex h-16 shrink-0 items-center px-6 border-b border-sidebar-border">
        <div className="flex items-center gap-2 font-mono font-bold text-lg text-sidebar-primary tracking-wider">
          <div className="w-4 h-4 bg-sidebar-primary rounded-sm animate-pulse" />
          RMM_CORE
        </div>
      </div>
      <div className="flex flex-1 flex-col overflow-y-auto pt-6 px-3">
        <nav className="flex-1 space-y-1">
          {navigation.map((item) => {
            const isActive = location === item.href || (item.href !== '/' && location.startsWith(item.href));
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground',
                  'group flex items-center px-3 py-2.5 text-sm font-medium rounded-md transition-colors'
                )}
              >
                <item.icon
                  className={cn(
                    isActive ? 'text-sidebar-primary' : 'text-sidebar-foreground/70 group-hover:text-sidebar-primary',
                    'mr-3 flex-shrink-0 h-5 w-5'
                  )}
                  aria-hidden="true"
                />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>
      <div className="p-4 border-t border-sidebar-border">
        <button
          onClick={() => logout()}
          className="group flex w-full items-center px-3 py-2.5 text-sm font-medium rounded-md text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground transition-colors"
        >
          <LogOut className="text-sidebar-foreground/70 group-hover:text-destructive mr-3 flex-shrink-0 h-5 w-5 transition-colors" />
          Desconectar
        </button>
      </div>
    </div>
  );
}
