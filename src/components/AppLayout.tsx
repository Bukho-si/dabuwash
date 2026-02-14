import { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import {
  LayoutDashboard,
  PlusCircle,
  Receipt,
  Clock,
  BarChart3,
  DollarSign,
  Users,
  LogOut,
  Droplets,
  Package,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface NavItem {
  label: string;
  path: string;
  icon: ReactNode;
  roles: string[];
}

const navItems: NavItem[] = [
  { label: "Dashboard", path: "/", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["admin", "manager", "cashier"] },
  { label: "New Sale", path: "/new-sale", icon: <PlusCircle className="h-5 w-5" />, roles: ["admin", "manager", "cashier"] },
  { label: "Sales", path: "/sales", icon: <Receipt className="h-5 w-5" />, roles: ["admin", "manager", "cashier"] },
  { label: "Stock", path: "/stock", icon: <Package className="h-5 w-5" />, roles: ["admin", "manager"] },
  { label: "Shifts", path: "/shifts", icon: <Clock className="h-5 w-5" />, roles: ["admin", "manager"] },
  { label: "Reports", path: "/reports", icon: <BarChart3 className="h-5 w-5" />, roles: ["admin", "manager"] },
  { label: "Pricing", path: "/pricing", icon: <DollarSign className="h-5 w-5" />, roles: ["admin", "manager"] },
  { label: "Users", path: "/users", icon: <Users className="h-5 w-5" />, roles: ["admin"] },
];

export default function AppLayout({ children }: { children: ReactNode }) {
  const { role, signOut } = useAuth();
  const navigate = useNavigate();

  const filteredNav = navItems.filter((item) => role && item.roles.includes(role));

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Top header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-card px-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
            <Droplets className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="font-bold text-lg">Dabu</span>
        </div>
        <Button variant="ghost" size="sm" onClick={handleSignOut} className="gap-2 text-muted-foreground">
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Sign Out</span>
        </Button>
      </header>

      {/* Content area */}
      <main className="flex-1 p-4 pb-20 md:pb-4 animate-fade-in">
        {children}
      </main>

      {/* Bottom nav for mobile */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t bg-card px-1 py-1 md:hidden">
        {filteredNav.slice(0, 5).map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              cn(
                "flex flex-col items-center gap-0.5 rounded-lg px-3 py-2 text-xs transition-colors",
                isActive ? "text-primary font-semibold" : "text-muted-foreground"
              )
            }
            end={item.path === "/"}
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Side nav for desktop */}
      <aside className="fixed left-0 top-14 bottom-0 z-20 hidden w-56 flex-col border-r bg-card p-3 md:flex">
        <nav className="flex flex-col gap-1">
          {filteredNav.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )
              }
              end={item.path === "/"}
            >
              {item.icon}
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Desktop content offset */}
      <style>{`
        @media (min-width: 768px) {
          main { margin-left: 14rem; }
        }
      `}</style>
    </div>
  );
}
