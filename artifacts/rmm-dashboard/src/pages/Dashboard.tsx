import { useGetDashboardStats, useListDevices } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Server, Activity, ShieldAlert, WifiOff, HardDrive, Cpu, MemoryStick } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Link } from 'wouter';

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: devices, isLoading: devicesLoading } = useListDevices({ status: 'offline' });

  if (statsLoading) {
    return <div className="h-full flex items-center justify-center font-mono">CARREGANDO TELEMETRIA...</div>;
  }

  if (!stats) return null;

  const osData = stats.devicesByOs?.map(os => ({
    name: os.os || 'Desconhecido',
    value: os.count
  })) || [];

  const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))'];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-mono uppercase tracking-tight">Centro de Operações</h1>
          <p className="text-muted-foreground">Visão geral do parque tecnológico</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-primary">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium uppercase tracking-wider">Total de Agentes</CardTitle>
            <Server className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-mono">{stats.totalDevices}</div>
            <div className="flex gap-2 mt-2">
              <span className="text-xs text-emerald-500 font-mono flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                {stats.onlineDevices} Online
              </span>
              <span className="text-xs text-destructive font-mono flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-destructive"></span>
                {stats.offlineDevices} Offline
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-destructive">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium uppercase tracking-wider">Alertas Ativos</CardTitle>
            <ShieldAlert className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-mono text-destructive">{stats.activeAlerts}</div>
            <p className="text-xs text-muted-foreground mt-2 font-mono">Incidentes aguardando resolução</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-chart-3">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium uppercase tracking-wider">Média de CPU</CardTitle>
            <Cpu className="h-4 w-4 text-chart-3" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-mono">{stats.avgCpuUsage?.toFixed(1) || 0}%</div>
            <div className="w-full bg-secondary h-1.5 mt-3 rounded-full overflow-hidden">
              <div 
                className="bg-chart-3 h-full" 
                style={{ width: `${Math.min(100, stats.avgCpuUsage || 0)}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-chart-4">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium uppercase tracking-wider">Média de RAM</CardTitle>
            <MemoryStick className="h-4 w-4 text-chart-4" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-mono">{stats.avgMemoryUsage?.toFixed(1) || 0}%</div>
            <div className="w-full bg-secondary h-1.5 mt-3 rounded-full overflow-hidden">
              <div 
                className="bg-chart-4 h-full" 
                style={{ width: `${Math.min(100, stats.avgMemoryUsage || 0)}%` }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="uppercase tracking-wider text-sm flex items-center gap-2">
              <WifiOff className="w-4 h-4 text-destructive" /> 
              Dispositivos Offline
            </CardTitle>
          </CardHeader>
          <CardContent>
            {devicesLoading ? (
              <div className="h-[200px] flex items-center justify-center text-sm font-mono text-muted-foreground">Buscando...</div>
            ) : !devices || devices.length === 0 ? (
              <div className="h-[200px] flex items-center justify-center text-sm font-mono text-emerald-500 bg-emerald-500/10 rounded-md border border-emerald-500/20">
                Nenhum dispositivo offline detectado.
              </div>
            ) : (
              <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
                {devices.map(device => (
                  <div key={device.id} className="flex items-center justify-between p-3 border border-destructive/20 bg-destructive/5 rounded-md">
                    <div>
                      <Link href={`/dispositivos/${device.id}`} className="font-bold hover:underline font-mono">
                        {device.hostname}
                      </Link>
                      <div className="text-xs text-muted-foreground font-mono mt-1">
                        Visto por último: {device.lastSeen ? new Date(device.lastSeen).toLocaleString('pt-BR') : 'Nunca'}
                      </div>
                    </div>
                    <Badge variant="destructive" className="uppercase font-mono text-[10px]">Desconectado</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="uppercase tracking-wider text-sm">Distribuição de OS</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center h-[300px]">
            {osData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={osData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                  >
                    {osData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', fontFamily: 'monospace' }}
                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-muted-foreground font-mono text-sm">Sem dados</div>
            )}
            <div className="flex flex-wrap justify-center gap-3 mt-4">
              {osData.map((os, idx) => (
                <div key={os.name} className="flex items-center gap-1.5 text-xs font-mono">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></span>
                  {os.name} ({os.value})
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
