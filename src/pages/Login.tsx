import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Droplets, Shield, Briefcase, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const demoRoles = [
  { role: "admin", label: "Admin", icon: Shield, desc: "Full access" },
  { role: "manager", label: "Manager", icon: Briefcase, desc: "Sales, shifts, reports" },
  { role: "cashier", label: "Cashier", icon: User, desc: "Dashboard & sales" },
];

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<string | null>(null);
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const { error } = await signIn(email, password);
    setIsLoading(false);
    if (error) {
      toast({ title: "Login failed", description: error.message, variant: "destructive" });
    } else {
      navigate("/");
    }
  };

  const handleDemoLogin = async (role: string) => {
    setDemoLoading(role);
    try {
      const { data, error } = await supabase.functions.invoke("demo-login", {
        body: { role },
      });

      if (error || !data?.session) {
        toast({ title: "Demo login failed", description: error?.message || "Please try again", variant: "destructive" });
        setDemoLoading(null);
        return;
      }

      await supabase.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });

      navigate("/");
    } catch {
      toast({ title: "Demo login failed", description: "Please try again", variant: "destructive" });
    }
    setDemoLoading(null);
  };

  const anyLoading = isLoading || !!demoLoading;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-4 animate-fade-in">
        <Card>
          <CardHeader className="text-center space-y-2">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary">
              <Droplets className="h-7 w-7 text-primary-foreground" />
            </div>
            <CardTitle className="text-2xl font-bold">Dabu Car Wash</CardTitle>
            <CardDescription>Sign in to manage your business</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="touch-target"
                  disabled={anyLoading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="touch-target"
                  disabled={anyLoading}
                />
              </div>
              <Button type="submit" className="w-full touch-target text-base font-semibold" disabled={anyLoading}>
                {isLoading ? "Signing in..." : "Sign In"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-sm font-semibold text-center text-muted-foreground mb-3">Quick Demo Access</p>
            <div className="grid grid-cols-3 gap-2">
              {demoRoles.map(({ role, label, icon: Icon, desc }) => (
                <button
                  key={role}
                  onClick={() => handleDemoLogin(role)}
                  disabled={anyLoading}
                  className="flex flex-col items-center gap-1.5 rounded-xl border-2 border-border p-3 text-center transition-all hover:border-primary hover:bg-primary/5 disabled:opacity-50 touch-target"
                >
                  <Icon className="h-5 w-5 text-primary" />
                  <span className="text-sm font-semibold">{label}</span>
                  <span className="text-[10px] text-muted-foreground leading-tight">{desc}</span>
                  {demoLoading === role && (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  )}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
