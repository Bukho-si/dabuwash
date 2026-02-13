import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil } from "lucide-react";

interface Service {
  id: string;
  name: string;
  price: number;
  category: string;
  is_active: boolean;
}

export default function Pricing() {
  const { role } = useAuth();
  const { toast } = useToast();
  const isAdmin = role === "admin";
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [formName, setFormName] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formCategory, setFormCategory] = useState("wash");

  const fetchServices = async () => {
    const { data } = await supabase.from("services").select("*").order("category").order("price");
    if (data) setServices(data.map(s => ({ ...s, price: Number(s.price) })));
    setLoading(false);
  };

  useEffect(() => { fetchServices(); }, []);

  const openAdd = () => {
    setEditingService(null);
    setFormName("");
    setFormPrice("");
    setFormCategory("wash");
    setDialogOpen(true);
  };

  const openEdit = (service: Service) => {
    setEditingService(service);
    setFormName(service.name);
    setFormPrice(String(service.price));
    setFormCategory(service.category);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    const price = parseFloat(formPrice);
    if (!formName || isNaN(price)) return;

    if (editingService) {
      await supabase.from("services").update({ name: formName, price, category: formCategory }).eq("id", editingService.id);
    } else {
      await supabase.from("services").insert({ name: formName, price, category: formCategory });
    }
    setDialogOpen(false);
    fetchServices();
    toast({ title: editingService ? "Service updated" : "Service added" });
  };

  const categories = [...new Set(services.map(s => s.category))];

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Pricing</h1>
          {isAdmin && (
            <Button onClick={openAdd} size="sm" className="gap-2">
              <Plus className="h-4 w-4" /> Add
            </Button>
          )}
        </div>

        {categories.map((cat) => (
          <div key={cat} className="space-y-2">
            <h2 className="text-sm font-semibold uppercase text-muted-foreground tracking-wider">{cat}</h2>
            {services.filter(s => s.category === cat).map((service) => (
              <Card key={service.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-semibold">{service.name}</p>
                    <p className="text-sm text-muted-foreground">{service.category}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <p className="text-xl font-bold text-primary">₱{service.price}</p>
                    {isAdmin && (
                      <Button variant="ghost" size="icon" onClick={() => openEdit(service)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ))}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingService ? "Edit Service" : "Add Service"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input value={formName} onChange={(e) => setFormName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Price (₱)</Label>
                <Input type="number" value={formPrice} onChange={(e) => setFormPrice(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Category</Label>
                <Input value={formCategory} onChange={(e) => setFormCategory(e.target.value)} />
              </div>
              <Button onClick={handleSave} className="w-full touch-target">Save</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
