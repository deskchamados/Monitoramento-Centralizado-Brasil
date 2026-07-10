import { useListEvents } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Activity } from 'lucide-react';
import { Link } from 'wouter';

export default function Events() {
  const { data: events, isLoading } = useListEvents({ limit: 100 });

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-mono uppercase tracking-tight">Timeline de Eventos</h1>
          <p className="text-muted-foreground">Registro de atividade de todo o parque</p>
        </div>
      </div>

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle className="uppercase tracking-wider text-sm flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary" /> Feed Global
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="font-mono uppercase text-xs w-[180px]">Timestamp</TableHead>
                <TableHead className="font-mono uppercase text-xs w-[150px]">Tipo</TableHead>
                <TableHead className="font-mono uppercase text-xs w-[200px]">Origem</TableHead>
                <TableHead className="font-mono uppercase text-xs w-full">Detalhes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center font-mono text-muted-foreground">Coletando telemetria...</TableCell>
                </TableRow>
              ) : !events || events.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center font-mono text-muted-foreground">Sem eventos recentes.</TableCell>
                </TableRow>
              ) : (
                events.map((event) => (
                  <TableRow key={event.id} className="hover:bg-muted/50">
                    <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(event.createdAt).toLocaleString('pt-BR')}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="font-mono text-[10px] uppercase bg-secondary/50">
                        {event.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono font-bold text-sm">
                      {event.deviceId ? (
                        <Link href={`/dispositivos/${event.deviceId}`} className="hover:text-primary transition-colors">
                          {event.deviceName || `ID: ${event.deviceId}`}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">Sistema</span>
                      )}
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
    </div>
  );
}
