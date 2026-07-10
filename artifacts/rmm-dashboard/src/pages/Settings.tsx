import { useState } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { KeyRound, ShieldCheck, Copy, Check } from 'lucide-react';
import { toast } from 'sonner';

export default function Settings() {
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);

  // In a real app, this would be fetched from the backend config endpoint.
  // For the RMM mockup, we can use a hardcoded registration key that the agent expects.
  const registrationKey = "RMM-REG-KEY-7F9B2D-PROD";

  const copyToClipboard = () => {
    navigator.clipboard.writeText(registrationKey);
    setCopied(true);
    toast.success('Chave copiada para a área de transferência');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-mono uppercase tracking-tight">Configurações Globais</h1>
          <p className="text-muted-foreground">Parâmetros de sistema e segurança</p>
        </div>
      </div>

      <Card className="border-l-4 border-l-primary">
        <CardHeader>
          <CardTitle className="uppercase tracking-wider text-sm flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-primary" /> Credenciais de Agente
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Utilize esta chave durante a instalação do agente nos dispositivos clientes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Chave de Registro (Registration Key)</Label>
              <div className="flex gap-2">
                <Input 
                  readOnly 
                  value={registrationKey} 
                  className="font-mono text-sm bg-secondary/50 font-bold tracking-widest text-primary" 
                />
                <Button variant="outline" size="icon" onClick={copyToClipboard}>
                  {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </div>
            
            <div className="bg-muted p-4 rounded-md border border-border">
              <h4 className="font-mono uppercase text-xs font-bold mb-2 flex items-center gap-1">
                <Terminal className="w-3 h-3" /> Exemplo de Instalação (Linux)
              </h4>
              <pre className="font-mono text-xs text-muted-foreground whitespace-pre-wrap break-words">
                {`curl -sSL https://rmm.empresa.com/install.sh | sudo bash -s -- --key="${registrationKey}"`}
              </pre>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="uppercase tracking-wider text-sm flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" /> Perfil do Operador
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input readOnly value={user?.name || ''} className="font-mono text-sm bg-muted/50" />
            </div>
            <div className="space-y-2">
              <Label>Identificação (Email)</Label>
              <Input readOnly value={user?.email || ''} className="font-mono text-sm bg-muted/50" />
            </div>
            <div className="space-y-2">
              <Label>Nível de Acesso</Label>
              <Input readOnly value={user?.role?.toUpperCase() || ''} className="font-mono text-sm bg-muted/50 font-bold" />
            </div>
            <div className="space-y-2">
              <Label>Data de Criação</Label>
              <Input readOnly value={user ? new Date(user.createdAt).toLocaleString('pt-BR') : ''} className="font-mono text-sm bg-muted/50" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Terminal(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" x2="20" y1="19" y2="19" />
    </svg>
  )
}
