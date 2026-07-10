import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { Route, Switch, Router as WouterRouter } from 'wouter';
import { Shell, ProtectedRoute } from '@/components/layout/Shell';
import { AuthProvider } from '@/hooks/use-auth';

// Pages
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import Devices from '@/pages/Devices';
import DeviceDetail from '@/pages/DeviceDetail';
import Alerts from '@/pages/Alerts';
import Events from '@/pages/Events';
import Audit from '@/pages/Audit';
import Settings from '@/pages/Settings';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center h-full font-mono">
      <h1 className="text-4xl font-bold text-destructive">404</h1>
      <p className="mt-2 text-muted-foreground uppercase tracking-widest">Página não encontrada</p>
    </div>
  );
}

function Router() {
  return (
    <Shell>
      <Switch>
        <Route path="/login" component={Login} />
        <ProtectedRoute path="/" component={Dashboard} />
        <ProtectedRoute path="/dispositivos" component={Devices} />
        <ProtectedRoute path="/dispositivos/:id" component={DeviceDetail} />
        <ProtectedRoute path="/alertas" component={Alerts} />
        <ProtectedRoute path="/eventos" component={Events} />
        <ProtectedRoute path="/auditoria" component={Audit} />
        <ProtectedRoute path="/configuracoes" component={Settings} />
        <Route component={NotFound} />
      </Switch>
    </Shell>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL?.replace(/\/$/, '') || ''}>
        <AuthProvider>
          <Router />
        </AuthProvider>
      </WouterRouter>
      <Toaster theme="dark" position="top-right" className="font-mono" />
    </QueryClientProvider>
  );
}

export default App;
