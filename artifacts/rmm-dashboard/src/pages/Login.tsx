import { useLocation } from 'wouter';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/hooks/use-auth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Terminal } from 'lucide-react';
import { toast } from 'sonner';

const loginSchema = z.object({
  username: z.string().min(1, 'Login é obrigatório'),
  password: z.string().min(1, 'Senha é obrigatória'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function Login() {
  const [, setLocation] = useLocation();
  const { login } = useAuth();

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Credenciais inválidas');
        return;
      }
      login(json.token);
      toast.success('Autenticação bem-sucedida');
      setLocation('/');
    } catch {
      toast.error('Erro de conexão com o servidor');
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />

      <div className="z-10 w-full max-w-md">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 bg-primary/10 rounded-xl border border-primary/20 flex items-center justify-center mb-4">
            <Terminal className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-2xl font-mono font-bold tracking-wider">RMM_CORE</h1>
          <p className="text-muted-foreground text-sm uppercase tracking-widest mt-2">Acesso Restrito</p>
        </div>

        <Card className="border-border/50 shadow-2xl backdrop-blur-sm bg-card/95">
          <CardHeader>
            <CardTitle className="text-xl">Autenticação</CardTitle>
            <CardDescription>Insira suas credenciais para acessar o painel de operações.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" autoComplete="off">
              <div className="space-y-2">
                <Label htmlFor="username">Login</Label>
                <Input
                  id="username"
                  type="text"
                  placeholder="Admin"
                  autoComplete="username"
                  className="font-mono text-sm"
                  {...register('username')}
                />
                {errors.username && <span className="text-destructive text-xs">{errors.username.message}</span>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Senha</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  className="font-mono text-sm tracking-widest"
                  {...register('password')}
                />
                {errors.password && <span className="text-destructive text-xs">{errors.password.message}</span>}
              </div>

              <Button
                type="submit"
                className="w-full font-mono uppercase tracking-wider"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Validando...' : 'Iniciar Sessão'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
