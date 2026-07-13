import { useState } from 'react';
import { useListDevices, useCreateDevice, useDeleteDevice, DeviceStatus, Device } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Server, Search, Plus, Trash2, Cpu, HardDrive, CheckCircle2, Download, Terminal, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

const createDeviceSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório'),
  hostname: z.string().min(1, 'Hostname é obrigatório'),
  description: z.string().optional(),
});

type CreateDeviceForm = z.infer<typeof createDeviceSchema>;

export default function Devices() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'offline'>('all');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createdDevice, setCreatedDevice] = useState<(Device & { registrationKey?: string }) | null>(null);
  const [isDownloading, setIsDownloading] = useState<'linux' | 'windows' | null>(null);
  const queryClient = useQueryClient();

  const { data: devices, isLoading } = useListDevices({ 
    search: search.length > 2 ? search : undefined,
    status: statusFilter === 'all' ? undefined : statusFilter as any
  });

  const createDeviceMutation = useCreateDevice();
  const deleteDeviceMutation = useDeleteDevice();

  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateDeviceForm>({
    resolver: zodResolver(createDeviceSchema)
  });

  const onSubmitCreate = (data: CreateDeviceForm) => {
    createDeviceMutation.mutate({ data }, {
      onSuccess: (device) => {
        toast.success('Dispositivo registrado com sucesso');
        queryClient.invalidateQueries({ queryKey: ['/api/devices'] });
        setCreatedDevice(device as Device & { registrationKey?: string });
        reset();
      },
      onError: () => {
        toast.error('Erro ao registrar dispositivo');
      }
    });
  };

  const handleDownloadInstaller = async (platform: 'linux' | 'windows') => {
    if (!createdDevice) return;
    setIsDownloading(platform);
    try {
      const token = localStorage.getItem('rmm_token');
      const res = await fetch(`/api/devices/${createdDevice.id}/installer?platform=${platform}`, {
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
      toast.success('Instalador baixado. Copie para o dispositivo e execute.');
    } catch {
      toast.error('Erro ao baixar o instalador');
    } finally {
      setIsDownloading(null);
    }
  };

  const closeCreateFlow = () => {
    setIsCreateOpen(false);
    setCreatedDevice(null);
  };

  const serverOrigin = window.location.origin;
  const windowsOneLiner = createdDevice
    ? `irm "${serverOrigin}/api/devices/${createdDevice.id}/installer.ps1?key=${createdDevice.registrationKey}" | iex`
    : '';
  const linuxOneLiner = createdDevice
    ? `curl -fsSL "${serverOrigin}/api/devices/${createdDevice.id}/installer.sh?key=${createdDevice.registrationKey}" | sudo bash`
    : '';

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (confirm('Tem certeza que deseja remover este dispositivo permanentemente?')) {
      deleteDeviceMutation.mutate({ id }, {
        onSuccess: () => {
          toast.success('Dispositivo removido');
          queryClient.invalidateQueries({ queryKey: ['/api/devices'] });
        },
        onError: () => {
          toast.error('Erro ao remover dispositivo');
        }
      });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-mono uppercase tracking-tight">Dispositivos</h1>
          <p className="text-muted-foreground">Gerenciamento e status do inventário</p>
        </div>
        
        <Dialog open={isCreateOpen} onOpenChange={(open) => { setIsCreateOpen(open); if (!open) setCreatedDevice(null); }}>
          <DialogTrigger asChild>
            <Button className="font-mono uppercase tracking-wider">
              <Plus className="w-4 h-4 mr-2" />
              Novo Agente
            </Button>
          </DialogTrigger>
          <DialogContent className="border-border sm:max-w-md">
            {!createdDevice ? (
              <>
                <DialogHeader>
                  <DialogTitle className="font-mono uppercase tracking-wider">Registrar Novo Dispositivo</DialogTitle>
                  <DialogDescription>Leva 10 segundos. Depois é só baixar e rodar o instalador.</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit(onSubmitCreate)} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Nome Amigável</Label>
                    <Input id="name" className="font-mono text-sm" placeholder="Servidor BD 01" autoFocus {...register('name')} />
                    {errors.name && <span className="text-destructive text-xs">{errors.name.message}</span>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="hostname">Hostname</Label>
                    <Input id="hostname" className="font-mono text-sm" placeholder="srv-db-01.corp.local" {...register('hostname')} />
                    {errors.hostname && <span className="text-destructive text-xs">{errors.hostname.message}</span>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">Descrição (Opcional)</Label>
                    <Input id="description" className="font-mono text-sm" placeholder="Banco de dados principal" {...register('description')} />
                  </div>
                  <DialogFooter className="mt-6">
                    <Button type="button" variant="outline" onClick={closeCreateFlow}>Cancelar</Button>
                    <Button type="submit" disabled={createDeviceMutation.isPending}>
                      {createDeviceMutation.isPending ? 'Registrando...' : 'Registrar Dispositivo'}
                    </Button>
                  </DialogFooter>
                </form>
              </>
            ) : (
              <>
                <DialogHeader>
                  <DialogTitle className="font-mono uppercase tracking-wider flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    Dispositivo Registrado
                  </DialogTitle>
                  <DialogDescription>
                    Agora baixe o instalador e execute-o em <span className="font-mono text-foreground">{createdDevice.hostname}</span>. Ele já vem configurado — sem edição manual.
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-3 mt-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Windows — cole no PowerShell (já eleva e instala tudo)</Label>
                    <div className="flex items-center gap-2 rounded-md border border-border bg-secondary/40 px-3 py-2">
                      <code className="text-xs font-mono flex-1 truncate">{windowsOneLiner}</code>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 shrink-0"
                        onClick={() => { navigator.clipboard.writeText(windowsOneLiner); toast.success('Comando copiado'); }}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Linux/macOS — cole no terminal</Label>
                    <div className="flex items-center gap-2 rounded-md border border-border bg-secondary/40 px-3 py-2">
                      <code className="text-xs font-mono flex-1 truncate">{linuxOneLiner}</code>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 shrink-0"
                        onClick={() => { navigator.clipboard.writeText(linuxOneLiner); toast.success('Comando copiado'); }}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">Prefere baixar o arquivo em vez de colar o comando?</p>
                  <div className="grid grid-cols-2 gap-3">
                    <Button
                      variant="outline"
                      className="font-mono h-auto py-2.5 flex-col gap-1"
                      disabled={isDownloading !== null}
                      onClick={() => handleDownloadInstaller('linux')}
                    >
                      <Terminal className="w-4 h-4" />
                      <span className="text-xs">{isDownloading === 'linux' ? 'Gerando...' : 'Linux (.sh)'}</span>
                    </Button>
                    <Button
                      variant="outline"
                      className="font-mono h-auto py-2.5 flex-col gap-1"
                      disabled={isDownloading !== null}
                      onClick={() => handleDownloadInstaller('windows')}
                    >
                      <Download className="w-4 h-4" />
                      <span className="text-xs">{isDownloading === 'windows' ? 'Gerando...' : 'Windows (.ps1)'}</span>
                    </Button>
                  </div>
                </div>

                <DialogFooter className="mt-4">
                  <Button variant="outline" onClick={closeCreateFlow}>Fechar</Button>
                  <Link href={`/dispositivos/${createdDevice.id}`}>
                    <Button onClick={closeCreateFlow}>Ver Dispositivo</Button>
                  </Link>
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="flex flex-col sm:flex-row p-4 border-b border-border gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por hostname ou nome..."
                className="pl-9 font-mono"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="w-[180px]">
              <Select value={statusFilter} onValueChange={(val: any) => setStatusFilter(val)}>
                <SelectTrigger className="font-mono">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os Status</SelectItem>
                  <SelectItem value="online">Online</SelectItem>
                  <SelectItem value="offline">Offline</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="font-mono uppercase tracking-wider text-xs">Hostname</TableHead>
                <TableHead className="font-mono uppercase tracking-wider text-xs">Status</TableHead>
                <TableHead className="font-mono uppercase tracking-wider text-xs hidden md:table-cell">Sistema Operacional</TableHead>
                <TableHead className="font-mono uppercase tracking-wider text-xs hidden lg:table-cell">Hardware</TableHead>
                <TableHead className="font-mono uppercase tracking-wider text-xs hidden md:table-cell">Último Contato</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center font-mono text-muted-foreground">
                    Carregando inventário...
                  </TableCell>
                </TableRow>
              ) : !devices || devices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center font-mono text-muted-foreground">
                    Nenhum dispositivo encontrado.
                  </TableCell>
                </TableRow>
              ) : (
                devices.map((device) => (
                  <TableRow key={device.id} className="group">
                    <TableCell>
                      <Link href={`/dispositivos/${device.id}`} className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded bg-secondary flex items-center justify-center">
                          <Server className="w-4 h-4 text-primary" />
                        </div>
                        <div>
                          <div className="font-bold font-mono group-hover:text-primary transition-colors">{device.hostname}</div>
                          <div className="text-xs text-muted-foreground">{device.name}</div>
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell>
                      {device.status === 'online' ? (
                        <Badge variant="success" className="font-mono uppercase tracking-wider text-[10px]">Online</Badge>
                      ) : (
                        <Badge variant="destructive" className="font-mono uppercase tracking-wider text-[10px]">Offline</Badge>
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="font-mono text-sm">{device.os || 'Desconhecido'}</div>
                      <div className="text-xs text-muted-foreground">{device.osVersion}</div>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <div className="flex gap-3 text-xs font-mono text-muted-foreground">
                        <span className="flex items-center gap-1" title="CPU">
                          <Cpu className="w-3 h-3" />
                          {device.cpuModel ? device.cpuModel.split(' ')[0] : 'N/A'}
                        </span>
                        <span className="flex items-center gap-1" title="RAM">
                          <HardDrive className="w-3 h-3" />
                          {device.ramTotal ? `${Math.round(device.ramTotal / 1024 / 1024 / 1024)}GB` : 'N/A'}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell font-mono text-sm text-muted-foreground">
                      {device.lastSeen ? new Date(device.lastSeen).toLocaleString('pt-BR') : 'Nunca'}
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={(e) => handleDelete(device.id, e)}>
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
    </div>
  );
}
