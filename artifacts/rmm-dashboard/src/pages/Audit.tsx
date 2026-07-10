import { useListAuditLogs } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ClipboardList, ShieldAlert } from 'lucide-react';

export default function Audit() {
  const { data: logs, isLoading } = useListAuditLogs({ limit: 100 });

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-mono uppercase tracking-tight">Trilha de Auditoria</h1>
          <p className="text-muted-foreground">Registro imutável de ações administrativas</p>
        </div>
        <Badge variant="outline" className="border-primary text-primary font-mono uppercase">
          <ShieldAlert className="w-3 h-3 mr-1" /> Imutável
        </Badge>
      </div>

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle className="uppercase tracking-wider text-sm flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-chart-4" /> Ações Recentes
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="font-mono uppercase text-xs w-[180px]">Timestamp</TableHead>
                <TableHead className="font-mono uppercase text-xs w-[150px]">Operador</TableHead>
                <TableHead className="font-mono uppercase text-xs w-[150px]">Ação</TableHead>
                <TableHead className="font-mono uppercase text-xs w-[150px]">Alvo</TableHead>
                <TableHead className="font-mono uppercase text-xs w-full">Detalhes Técnicos</TableHead>
                <TableHead className="font-mono uppercase text-xs w-[120px]">Endereço IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center font-mono text-muted-foreground">Acessando registros...</TableCell>
                </TableRow>
              ) : !logs || logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center font-mono text-muted-foreground">Nenhum registro de auditoria encontrado.</TableCell>
                </TableRow>
              ) : (
                logs.map((log) => (
                  <TableRow key={log.id} className="hover:bg-muted/50">
                    <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('pt-BR')}
                    </TableCell>
                    <TableCell className="font-mono text-sm font-bold text-primary">
                      {log.userName || 'Sistema'}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-[10px] uppercase border-chart-4/50 text-chart-4">
                        {log.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {log.entity} {log.entityId ? `#${log.entityId}` : ''}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground max-w-xs truncate">
                      {log.details || '-'}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {log.ipAddress || '-'}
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
