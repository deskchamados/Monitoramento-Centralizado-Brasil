import { useState, useMemo } from 'react';
import { useParams } from 'wouter';
import { 
  useGetDevice, 
  useGetDeviceLatestMetrics,
  useListDeviceMetrics,
  useListDeviceEvents,
  useSendDeviceCommand,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Server, Activity, HardDrive, Cpu, Power, RefreshCw, LogOut, ArrowDownToLine, Terminal, Download } from 'lucide-react';
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import { toast } from 'sonner';

export default function DeviceDetail() {
  const { id } = useParams<{ id: string }>();
  const deviceId = parseInt(id || '0');
  const queryClient = useQueryClient();
  
  const { data: device, isLoading: deviceLoading } = useGetDevice(deviceId);
  const { data: latestMetrics } = useGetDeviceLatestMetrics(deviceId, { 
    query: { refetchInterval: 10000, queryKey: ['device', deviceId, 'latest-metrics'] } 
  });
  const { data: historyMetrics } = useListDeviceMetrics(deviceId, {
    query: { refetchInterval: 30000, queryKey: ['device', deviceId, 'metrics'] }
  });
  const { data: events } = useListDeviceEvents(deviceId);
  
  const commandMutation = useSendDeviceCommand();
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownloadInstaller = async (platform: 'linux' | 'windows') => {
    setIsDownloading(true);
    try {
      const token = localStorage.getItem('rmm_token');
      const res = await fetch(`/api/devices/${deviceId}/installer?platform=${platform}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Falha ao gerar instalador');
      const blob = await res.blob();
      const filename = platform === 'linux' ? 'install-rmm-agent.sh' : 'install-rmm-agent.ps1';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Instalador baixado. Execute-o no dispositivo com privilégios de administrador.');
    } catch {
      toast.error('Erro ao baixar o instalador');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCommand = (type: 'restart' | 'shutdown' | 'logoff' | 'update_agent' | 'collect_logs') => {
    if (confirm(`Tem certeza que deseja enviar o comando de ${type.toUpperCase()} para este dispositivo?`)) {
      commandMutation.mutate(
        { id: deviceId, data: { type } }, 
        {
          onSuccess: () => {
            toast.success(`Comando ${type} enviado com sucesso`);
          },
          onError: () => {
            toast.error(`Falha ao enviar comando ${type}`);
          }
        }
      );
    }
  };

  const chartData = useMemo(() => {
    if (!historyMetrics) return [];
    // Sort chronological for chart
    return [...historyMetrics].reverse().map(m => ({
      time: new Date(m.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      cpu: m.cpuUsage,
      mem: m.memoryUsage,
      netRx: m.networkRx ? m.networkRx / 1024 : 0, // KB/s
      netTx: m.networkTx ? m.networkTx / 1024 : 0, // KB/s
    }));
  }, [historyMetrics]);

  if (deviceLoading) {
    return <div className="h-full flex items-center justify-center font-mono">RECUPERANDO DADOS DO AGENTE...</div>;
  }

  if (!device) {
    return <div className="h-full flex items-center justify-center font-mono text-destructive">AGENTE NÃO ENCONTRADO</div>;
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold font-mono uppercase tracking-tight">{device.hostname}</h1>
            {device.status === 'online' ? (
              <Badge variant="success" className="font-mono uppercase tracking-wider">Online</Badge>
            ) : (
              <Badge variant="destructive" className="font-mono uppercase tracking-wider">Offline</Badge>
            )}
          </div>
          <p className="text-muted-foreground font-mono mt-1">{device.name}</p>
        </div>
        
        <div className="flex flex-wrap gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="default" size="sm" className="font-mono" disabled={isDownloading}>
                <Download className="w-4 h-4 mr-2" /> Baixar Instalador
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleDownloadInstaller('linux')} className="font-mono">
                Linux (.sh)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleDownloadInstaller('windows')} className="font-mono">
                Windows (.ps1)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" size="sm" className="font-mono" onClick={() => handleCommand('restart')} disabled={device.status !== 'online'}>
            <RefreshCw className="w-4 h-4 mr-2" /> Reiniciar
          </Button>
          <Button variant="outline" size="sm" className="font-mono text-destructive hover:bg-destructive hover:text-white border-destructive/50" onClick={() => handleCommand('shutdown')} disabled={device.status !== 'online'}>
            <Power className="w-4 h-4 mr-2" /> Desligar
          </Button>
          <Button variant="outline" size="sm" className="font-mono" onClick={() => handleCommand('logoff')} disabled={device.status !== 'online'}>
            <LogOut className="w-4 h-4 mr-2" /> Logoff
          </Button>
          <Button variant="secondary" size="sm" className="font-mono" onClick={() => handleCommand('update_agent')} disabled={device.status !== 'online'}>
            <ArrowDownToLine className="w-4 h-4 mr-2" /> Atualizar Agente
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium uppercase tracking-wider">Uso de CPU</CardTitle>
            <Cpu className="h-4 w-4 text-chart-3" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{latestMetrics?.cpuUsage?.toFixed(1) || 0}%</div>
            <div className="w-full bg-secondary h-1.5 mt-3 rounded-full overflow-hidden">
              <div 
                className={latestMetrics?.cpuUsage && latestMetrics.cpuUsage > 85 ? "bg-destructive h-full" : "bg-chart-3 h-full"} 
                style={{ width: `${Math.min(100, latestMetrics?.cpuUsage || 0)}%` }}
              />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium uppercase tracking-wider">Uso de Memória</CardTitle>
            <HardDrive className="h-4 w-4 text-chart-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{latestMetrics?.memoryUsage?.toFixed(1) || 0}%</div>
            <div className="text-xs text-muted-foreground font-mono mt-1">
              {latestMetrics?.memoryUsed ? `${Math.round(latestMetrics.memoryUsed / 1024 / 1024 / 1024)}GB / ` : ''}
              {device.ramTotal ? `${Math.round(device.ramTotal / 1024 / 1024 / 1024)}GB` : 'N/A'}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium uppercase tracking-wider">Armazenamento</CardTitle>
            <Server className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{latestMetrics?.diskUsage?.toFixed(1) || 0}%</div>
            <div className="w-full bg-secondary h-1.5 mt-3 rounded-full overflow-hidden">
              <div 
                className={latestMetrics?.diskUsage && latestMetrics.diskUsage > 90 ? "bg-destructive h-full" : "bg-primary h-full"} 
                style={{ width: `${Math.min(100, latestMetrics?.diskUsage || 0)}%` }}
              />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium uppercase tracking-wider">Uptime</CardTitle>
            <Activity className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              {latestMetrics?.uptime ? (
                (() => {
                  const days = Math.floor(latestMetrics.uptime / 86400);
                  const hours = Math.floor((latestMetrics.uptime % 86400) / 3600);
                  return `${days}d ${hours}h`;
                })()
              ) : 'N/A'}
            </div>
            <div className="text-xs text-muted-foreground font-mono mt-1">Agente v{device.agentVersion || 'Desconhecida'}</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-3 max-w-[400px]">
          <TabsTrigger value="overview" className="font-mono uppercase">Visão Geral</TabsTrigger>
          <TabsTrigger value="performance" className="font-mono uppercase">Performance</TabsTrigger>
          <TabsTrigger value="events" className="font-mono uppercase">Eventos</TabsTrigger>
        </TabsList>
        
        <TabsContent value="overview" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="uppercase tracking-wider text-sm">Informações do Sistema</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <div className="text-xs text-muted-foreground font-mono uppercase tracking-wider mb-1">Sistema Operacional</div>
                    <div className="font-mono">{device.os || 'N/A'} {device.osVersion ? `(${device.osVersion})` : ''}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground font-mono uppercase tracking-wider mb-1">Fabricante / Modelo</div>
                    <div className="font-mono">{device.manufacturer || 'N/A'} - {device.model || 'N/A'}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground font-mono uppercase tracking-wider mb-1">Processador</div>
                    <div className="font-mono">{device.cpuModel || 'N/A'} ({device.cpuCores || '?'} núcleos)</div>
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <div className="text-xs text-muted-foreground font-mono uppercase tracking-wider mb-1">Endereço IP</div>
                    <div className="font-mono">{device.ipAddress || 'N/A'}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground font-mono uppercase tracking-wider mb-1">Número de Série</div>
                    <div className="font-mono">{device.serialNumber || 'N/A'}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground font-mono uppercase tracking-wider mb-1">Registro</div>
                    <div className="font-mono">{new Date(device.createdAt).toLocaleString('pt-BR')}</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="performance" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="uppercase tracking-wider text-sm">Uso de CPU e Memória (Histórico)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 20, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                    <RechartsTooltip 
                      contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', fontFamily: 'monospace' }}
                      itemStyle={{ color: 'hsl(var(--foreground))' }}
                    />
                    <Line type="monotone" dataKey="cpu" name="CPU" stroke="hsl(var(--chart-3))" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                    <Line type="monotone" dataKey="mem" name="Memória" stroke="hsl(var(--chart-4))" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle className="uppercase tracking-wider text-sm">Tráfego de Rede (KB/s)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 5, right: 20, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                    <RechartsTooltip 
                      contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', fontFamily: 'monospace' }}
                      itemStyle={{ color: 'hsl(var(--foreground))' }}
                    />
                    <Area type="monotone" dataKey="netRx" name="Download" stackId="1" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.2} />
                    <Area type="monotone" dataKey="netTx" name="Upload" stackId="2" stroke="hsl(var(--chart-2))" fill="hsl(var(--chart-2))" fillOpacity={0.2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="events" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="uppercase tracking-wider text-sm">Log de Eventos do Agente</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="font-mono uppercase text-xs w-[180px]">Data/Hora</TableHead>
                    <TableHead className="font-mono uppercase text-xs">Tipo</TableHead>
                    <TableHead className="font-mono uppercase text-xs w-full">Mensagem</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!events || events.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="h-24 text-center font-mono text-muted-foreground">
                        Nenhum evento registrado.
                      </TableCell>
                    </TableRow>
                  ) : (
                    events.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                          {new Date(event.createdAt).toLocaleString('pt-BR')}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-[10px] uppercase">
                            {event.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {event.message}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
