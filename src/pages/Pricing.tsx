import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil } from "lucide-react";

interface VehicleType { id: string; name: string; }
interface Service { id: string; name: string; }
interface ServicePrice { id: string; service_id: string; vehicle_type_id: string; price: number; }
interface Extra { id: string; name: string; price: number; }

export default function Pricing() {
  const { role } = useAuth();
  const { toast } = useToast();
  const isAdmin = role === "admin";

  const [vehicleTypes, setVehicleTypes] = useState<VehicleType[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [servicePrices, setServicePrices] = useState<ServicePrice[]>([]);
  const [extras, setExtras] = useState<Extra[]>([]);
  const [loading, setLoading] = useState(true);

  const [priceDialogOpen, setPriceDialogOpen] = useState(false);
  const [editServiceId, setEditServiceId] = useState("");
  const [editVehicleTypeId, setEditVehicleTypeId] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editPriceId, setEditPriceId] = useState<string | null>(null);

  const fetchAll = async () => {
    const [vt, sv, sp, ex] = await Promise.all([
      supabase.from("vehicle_types").select("*").order("name"),
      supabase.from("services").select("*").order("name"),
      supabase.from("service_prices").select("*"),
      supabase.from("extras").select("*").order("name"),
    ]);
    if (vt.data) setVehicleTypes(vt.data);
    if (sv.data) setServices(sv.data);
    if (sp.data) setServicePrices(sp.data.map(s => ({ ...s, price: Number(s.price) })));
    if (ex.data) setExtras(ex.data.map(e => ({ ...e, price: Number(e.price) })));
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const openPriceEdit = (serviceId: string, vehicleTypeId: string) => {
    const existing = servicePrices.find(p => p.service_id === serviceId && p.vehicle_type_id === vehicleTypeId);
    setEditServiceId(serviceId);
    setEditVehicleTypeId(vehicleTypeId);
    setEditPrice(existing ? String(existing.price) : "");
    setEditPriceId(existing?.id || null);
    setPriceDialogOpen(true);
  };

  const handleSavePrice = async () => {
    const price = parseFloat(editPrice);
    if (isNaN(price)) return;

    if (editPriceId) {
      await supabase.from("service_prices").update({ price }).eq("id", editPriceId);
    } else {
      await supabase.from("service_prices").insert({
        service_id: editServiceId,
        vehicle_type_id: editVehicleTypeId,
        price,
      });
    }
    setPriceDialogOpen(false);
    fetchAll();
    toast({ title: "Price saved" });
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Pricing</h1>

        {loading ? (
          <Card className="animate-pulse"><CardContent className="p-6"><div className="h-32 bg-muted rounded" /></CardContent></Card>
        ) : (
          <>
            {/* Service prices matrix */}
            <div className="space-y-2">
              <h2 className="text-sm font-semibold uppercase text-muted-foreground tracking-wider">Service Prices</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-2 font-semibold">Service</th>
                      {vehicleTypes.map(vt => (
                        <th key={vt.id} className="text-center p-2 font-semibold">{vt.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {services.map(sv => (
                      <tr key={sv.id} className="border-b">
                        <td className="p-2 font-medium">{sv.name}</td>
                        {vehicleTypes.map(vt => {
                          const sp = servicePrices.find(p => p.service_id === sv.id && p.vehicle_type_id === vt.id);
                          return (
                            <td key={vt.id} className="text-center p-2">
                              {isAdmin ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openPriceEdit(sv.id, vt.id)}
                                  className="font-bold text-primary"
                                >
                                  {sp ? `₱${sp.price}` : "Set"}
                                </Button>
                              ) : (
                                <span className="font-bold text-primary">{sp ? `₱${sp.price}` : "—"}</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Extras */}
            <div className="space-y-2">
              <h2 className="text-sm font-semibold uppercase text-muted-foreground tracking-wider">Extras</h2>
              {extras.map(extra => (
                <Card key={extra.id}>
                  <CardContent className="flex items-center justify-between p-4">
                    <p className="font-semibold">{extra.name}</p>
                    <p className="text-xl font-bold text-primary">₱{extra.price}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}

        <Dialog open={priceDialogOpen} onOpenChange={setPriceDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Set Price</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Price (₱)</Label>
                <Input type="number" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} className="touch-target" />
              </div>
              <Button onClick={handleSavePrice} className="w-full touch-target">Save</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
