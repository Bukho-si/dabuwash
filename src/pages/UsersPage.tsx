import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

interface UserWithRole {
  user_id: string;
  full_name: string;
  role: string;
  role_id: string;
}

export default function UsersPage() {
  const { toast } = useToast();
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchUsers = async () => {
    const { data: roles } = await supabase.from("user_roles").select("id, user_id, role");
    const { data: profiles } = await supabase.from("profiles").select("user_id, full_name");

    if (roles && profiles) {
      const merged = roles.map((r) => {
        const profile = profiles.find((p) => p.user_id === r.user_id);
        return {
          user_id: r.user_id,
          full_name: profile?.full_name || "Unknown",
          role: r.role,
          role_id: r.id,
        };
      });
      setUsers(merged);
    }
    setLoading(false);
  };

  useEffect(() => { fetchUsers(); }, []);

  const updateRole = async (roleId: string, newRole: string) => {
    const { error } = await supabase.from("user_roles").update({ role: newRole as "admin" | "manager" | "cashier" }).eq("id", roleId);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Role updated" });
      fetchUsers();
    }
  };

  const roleColor = (role: string) => {
    if (role === "admin") return "destructive" as const;
    if (role === "manager") return "default" as const;
    return "secondary" as const;
  };

  return (
    <AppLayout>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Users</h1>
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <Card key={i} className="animate-pulse"><CardContent className="p-4"><div className="h-12 bg-muted rounded" /></CardContent></Card>)}
          </div>
        ) : (
          <div className="space-y-2">
            {users.map((u) => (
              <Card key={u.role_id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-semibold">{u.full_name || u.user_id.slice(0, 8)}</p>
                    <Badge variant={roleColor(u.role)} className="mt-1">{u.role}</Badge>
                  </div>
                  <Select value={u.role} onValueChange={(val) => updateRole(u.role_id, val)}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="manager">Manager</SelectItem>
                      <SelectItem value="cashier">Cashier</SelectItem>
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
