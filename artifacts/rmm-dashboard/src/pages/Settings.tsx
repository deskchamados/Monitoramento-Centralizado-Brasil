import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/hooks/use-auth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { KeyRound, ShieldCheck, Copy, Check, UserPlus, Terminal, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const REGISTRATION_KEY = "RMM-REG-KEY-7F9B2D-PROD";

const newUserSchema = z.object({
  name: z.string().min(2, 'Nome deve ter ao menos 2 caracteres'),
  username: z.string().min(2, 'Login deve ter ao menos 2 caracteres').regex(/^\S+$/, 'Login não pode ter espaços'),
  password: z.string().min(6, 'Senha deve ter ao menos 6 caracteres'),
  role: z.enum(['admin', 'operator', 'viewer']),
});
type NewUserForm = z.infer<typeof newUserSchema>;

function useUsers(token: string | null) {
  return useQuery({
    queryKey: ['users'],
    enabled: !!token,
    queryFn: async () => {
      const res = await fetch('/api/auth/users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Erro ao carregar usuários');
      return res.json() as Promise<Array<{ id: number; name: string; username: string; role: string; createdAt: string }>>;
    },
  });
}

export default function Settings() {
  const { user, token } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();

  const [copied, setCopied] = useState(false);
  const [showNewUser, setShowNewUser] = useState(false);

  const { data: users = [] } = useUsers(isAdmin ? token : null);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<NewUserForm>({
    resolver: zodResolver(newUserSchema),
    defaultValues: { role: 'operator' },
  });

  const copyKey = () => {
    navigator.clipboard.writeText(REGISTRATION_KEY);
    setCopied(true);
    toast.success('Chave copiada');
    setTimeout(() => setCopied(false), 2000);
  };

  const createUser = async (data: NewUserForm) => {
    const res = await fetch('/api/auth/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) { toast.error(json.error || 'Erro ao criar usuário'); return; }
    toast.success(`Usuário "${data.username}" criado`);
    reset();
    setShowNewUser(false);
    queryClient.invalidateQueries({ queryKey: ['users'] });
  };

  const deleteUser = async (id: number, username: string) => {
    if (!confirm(`Remover o usuário "${username}"?`)) return;
    const res = await fetch(`/api/auth/users/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) { const j = await res.json(); toast.error(j.error); return; }
    toast.success(`Usuário "${username}" removido`);
    queryClient.invalidateQueries({ queryKey: ['users'] });
  };

  const roleBadge = (role: string) => {
    const map: Record<string, string> = { admin: 'destructive', operator: 'default', viewer: 'secondary' };
    return <Badge variant={(map[role] ?? 'default') as any} className="font-mono uppercase text-xs">{role}</Badge>;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold font-mono uppercase tracking-tight">Configurações</h1>
        <p className="text-muted-foreground">Parâmetros de sistema e segurança</p>
      </div>

      {/* Operator profile */}
      <Card>
        <CardHeader>
          <CardTitle className="uppercase tracking-wider text-sm flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" /> Meu Perfil
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground uppercase">Nome</Label>
              <p className="font-mono text-sm font-semibold">{user?.name}</p>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground uppercase">Login</Label>
              <p className="font-mono text-sm font-semibold">{user?.username}</p>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground uppercase">Nível</Label>
              <div>{roleBadge(user?.role ?? '')}</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Agent key */}
      <Card className="border-l-4 border-l-primary">
        <CardHeader>
          <CardTitle className="uppercase tracking-wider text-sm flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-primary" /> Chave de Registro do Agente
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Utilize esta chave ao instalar o agente nos dispositivos clientes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input readOnly value={REGISTRATION_KEY} className="font-mono text-sm bg-secondary/50 font-bold tracking-widest text-primary" />
            <Button variant="outline" size="icon" onClick={copyKey}>
              {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            </Button>
          </div>
          <div className="bg-muted p-3 rounded border border-border">
            <p className="font-mono text-xs text-muted-foreground uppercase font-bold mb-1">Instalação rápida (Linux)</p>
            <pre className="font-mono text-xs text-muted-foreground break-all whitespace-pre-wrap">
              {`RMM_SERVER="https://seu-servidor.replit.app" RMM_KEY="${REGISTRATION_KEY}" node rmm-agent.mjs`}
            </pre>
          </div>
        </CardContent>
      </Card>

      {/* User management — admin only */}
      {isAdmin && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="uppercase tracking-wider text-sm flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-primary" /> Gerenciar Usuários
              </CardTitle>
              <CardDescription className="text-xs mt-1">Somente o administrador pode criar ou remover acessos.</CardDescription>
            </div>
            <Button size="sm" variant="outline" onClick={() => setShowNewUser(v => !v)} className="font-mono uppercase text-xs">
              {showNewUser ? 'Cancelar' : '+ Novo Usuário'}
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* New user form */}
            {showNewUser && (
              <form onSubmit={handleSubmit(createUser)} className="border border-border rounded-md p-4 space-y-3 bg-muted/30">
                <p className="font-mono text-xs uppercase text-muted-foreground font-bold">Novo Acesso</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Nome</Label>
                    <Input placeholder="João Silva" className="font-mono text-sm h-8" {...register('name')} />
                    {errors.name && <p className="text-destructive text-xs">{errors.name.message}</p>}
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Login</Label>
                    <Input placeholder="jsilva" className="font-mono text-sm h-8" {...register('username')} />
                    {errors.username && <p className="text-destructive text-xs">{errors.username.message}</p>}
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Senha</Label>
                    <Input type="password" className="font-mono text-sm h-8" {...register('password')} />
                    {errors.password && <p className="text-destructive text-xs">{errors.password.message}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="space-y-1 flex-1 max-w-[200px]">
                    <Label className="text-xs">Nível</Label>
                    <select {...register('role')} className="w-full h-8 rounded border border-input bg-background px-2 font-mono text-xs">
                      <option value="operator">Operador</option>
                      <option value="viewer">Visualizador</option>
                      <option value="admin">Administrador</option>
                    </select>
                  </div>
                  <Button type="submit" size="sm" disabled={isSubmitting} className="font-mono uppercase text-xs mt-5">
                    {isSubmitting ? 'Criando...' : 'Criar'}
                  </Button>
                </div>
              </form>
            )}

            {/* Users list */}
            <div className="space-y-1">
              {users.map(u => (
                <div key={u.id} className="flex items-center justify-between py-2 px-3 rounded hover:bg-muted/50 border border-transparent hover:border-border transition-colors">
                  <div className="flex items-center gap-4">
                    <div>
                      <p className="font-mono text-sm font-semibold">{u.username}</p>
                      <p className="text-xs text-muted-foreground">{u.name}</p>
                    </div>
                    {roleBadge(u.role)}
                  </div>
                  {u.id !== user?.id && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => deleteUser(u.id, u.username)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              ))}
              {users.length === 0 && (
                <p className="text-center text-muted-foreground text-xs font-mono py-4">Nenhum usuário cadastrado</p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
