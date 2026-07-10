import { useState } from 'react';
import { 
  useListAlerts, 
  useCreateAlert, 
  useDeleteAlert, 
  useListAlertEvents,
  useResolveAlertEvent,
  AlertType
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ShieldAlert, Plus, Trash2, CheckCircle2, AlertTriangle, AlertOctagon, Info } from 'lucide-react';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'wouter';

const createAlertSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório'),
  type: z.enum(['cpu_high', 'memory_high', 'disk_full', 'device_offline', 'agent_failure']),
  threshold: z.coerce.number().min(0).max(100),
});

type CreateAlertForm = z.infer<typeof createAlertSchema>;

export default function Alerts() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: alerts, isLoading: alertsLoading } = useListAlerts();
  const { data: events, isLoading: eventsLoading } = useListAlertEvents();

  const createAlertMutation = useCreateAlert();
  const deleteAlertMutation = useDeleteAlert();
  const resolveEventMutation = useResolveAlertEvent();

  const { register, handleSubmit, setValue, reset, formState: { errors } } = useForm<CreateAlertForm>({
    resolver: zodResolver(createAlertSchema),
    defaultValues: {
      type: 'cpu_high',
      threshold: 90
    }
  });

  const onSubmitCreate = (data: CreateAlertForm) => {
    createAlertMutation.mutate({ data }, {
      onSuccess: () => {
        toast.success('Regra de alerta criada');
        queryClient.invalidateQueries({ queryKey: ['/api/alerts'] });
        setIsCreateOpen(false);
        reset();
      },
      onError: () => {
        toast.error('Erro ao criar regra de alerta');
      }
    });
  };

  const handleDeleteRule = (id: number) => {
    if (confirm('Remover esta regra de alerta?')) {
      deleteAlertMutation.mutate({ id }, {
        onSuccess: () => {
          toast.success('Regra removida');
          queryClient.invalidateQueries({ queryKey: ['/api/alerts'] });
        }
      });
    }
  };

  const handleResolveEvent = (id: number) => {
    resolveEventMutation.mutate({ id }, {
      onSuccess: () => {
        toast.success('Incidente marcado como resolvido');
        queryClient.invalidateQueries({ queryKey: ['/api/alerts/events'] });
        queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats'] });
      }
    });
  };

  const getSeverityIcon = (severity: string) => {
    switch(severity) {
      case 'critical': return <AlertOctagon className="w-4 h-4 text-destructive" />;
      case 'warning': return <AlertTriangle className="w-4 h-4 text-amber-500" />;
      default: return <Info className="w-4 h-4 text-primary" />;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-mono uppercase tracking-tight">Central de Alertas</h1>
          <p className="text-muted-foreground">Monitoramento de incidentes e regras</p>
        </div>
      </div>

      <Tabs defaultValue="incidents" className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-[400px]">
          <TabsTrigger value="incidents" className="font-mono uppercase tracking-wider">Incidentes Ativos</TabsTrigger>
          <TabsTrigger value="rules" className="font-mono uppercase tracking-wider">Regras de Alerta</TabsTrigger>
        </TabsList>
        
        <TabsContent value="incidents" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="uppercase tracking-wider text-sm flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-destructive" /> Registro de Incidentes
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="font-mono uppercase text-xs w-[180px]">Disparo</TableHead>
                    <TableHead className="font-mono uppercase text-xs">Severidade</TableHead>
                    <TableHead className="font-mono uppercase text-xs">Agente</TableHead>
                    <TableHead className="font-mono uppercase text-xs w-full">Mensagem</TableHead>
                    <TableHead className="font-mono uppercase text-xs text-right">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {eventsLoading ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center font-mono text-muted-foreground">Buscando incidentes...</TableCell>
                    </TableRow>
                  ) : !events || events.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center font-mono text-emerald-500">Nenhum incidente ativo no momento. Tudo limpo.</TableCell>
                    </TableRow>
                  ) : (
                    events.map((event) => (
                      <TableRow key={event.id} className={!event.resolvedAt ? "bg-destructive/5" : "opacity-60"}>
                        <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                          {new Date(event.createdAt).toLocaleString('pt-BR')}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getSeverityIcon(event.severity)}
                            <span className="font-mono text-xs uppercase">{event.severity}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono font-bold">
                          <Link href={`/dispositivos/${event.deviceId}`} className="hover:underline">
                            {event.deviceName}
                          </Link>
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {event.message}
                        </TableCell>
                        <TableCell className="text-right">
                          {!event.resolvedAt ? (
                            <Button size="sm" variant="outline" className="font-mono text-xs" onClick={() => handleResolveEvent(event.id)}>
                              <CheckCircle2 className="w-3 h-3 mr-1" /> Resolver
                            </Button>
                          ) : (
                            <Badge variant="success" className="font-mono text-[10px] uppercase">Resolvido</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rules" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-border">
              <CardTitle className="uppercase tracking-wider text-sm">Configuração de Regras</CardTitle>
              <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="font-mono uppercase tracking-wider">
                    <Plus className="w-4 h-4 mr-2" /> Nova Regra
                  </Button>
                </DialogTrigger>
                <DialogContent className="border-border">
                  <DialogHeader>
                    <DialogTitle className="font-mono uppercase tracking-wider">Criar Regra de Alerta</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleSubmit(onSubmitCreate)} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Nome da Regra</Label>
                      <Input id="name" className="font-mono text-sm" placeholder="Alerta de CPU Alta" {...register('name')} />
                      {errors.name && <span className="text-destructive text-xs">{errors.name.message}</span>}
                    </div>
                    <div className="space-y-2">
                      <Label>Tipo de Métrica</Label>
                      <Select defaultValue="cpu_high" onValueChange={(v: any) => setValue('type', v)}>
                        <SelectTrigger className="font-mono">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cpu_high">Uso de CPU</SelectItem>
                          <SelectItem value="memory_high">Uso de Memória</SelectItem>
                          <SelectItem value="disk_full">Espaço em Disco</SelectItem>
                          <SelectItem value="device_offline">Agente Offline</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="threshold">Limite / Gatilho (%)</Label>
                      <Input id="threshold" type="number" className="font-mono text-sm" {...register('threshold')} />
                      <p className="text-xs text-muted-foreground font-mono">Para alertas de offline, este valor é ignorado.</p>
                      {errors.threshold && <span className="text-destructive text-xs">{errors.threshold.message}</span>}
                    </div>
                    <DialogFooter className="mt-6">
                      <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>Cancelar</Button>
                      <Button type="submit" disabled={createAlertMutation.isPending}>Salvar Regra</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="font-mono uppercase text-xs">Nome da Regra</TableHead>
                    <TableHead className="font-mono uppercase text-xs">Métrica</TableHead>
                    <TableHead className="font-mono uppercase text-xs">Gatilho</TableHead>
                    <TableHead className="font-mono uppercase text-xs">Status</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {alertsLoading ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center font-mono text-muted-foreground">Carregando regras...</TableCell>
                    </TableRow>
                  ) : !alerts || alerts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center font-mono text-muted-foreground">Nenhuma regra configurada.</TableCell>
                    </TableRow>
                  ) : (
                    alerts.map((alert) => (
                      <TableRow key={alert.id}>
                        <TableCell className="font-mono font-bold">{alert.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-[10px] uppercase">{alert.type.replace('_', ' ')}</Badge>
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {alert.type !== 'device_offline' && alert.type !== 'agent_failure' ? `> ${alert.threshold}%` : 'N/A'}
                        </TableCell>
                        <TableCell>
                          {alert.enabled ? (
                            <Badge variant="success" className="font-mono text-[10px] uppercase">Ativo</Badge>
                          ) : (
                            <Badge variant="secondary" className="font-mono text-[10px] uppercase">Inativo</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => handleDeleteRule(alert.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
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
