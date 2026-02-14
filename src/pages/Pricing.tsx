import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil } from "lucide-react";

interface VehicleType { id: string; name: string; active: boolean; }
interface Service { id: string; name: string; active: boolean; }
interface ServicePrice { id: string; service_id: string; vehicle_type_id: string; price: number; }
interface Extra { id: string; name: string; price: number; active: boolean; }

export default function Pricing() {
  const { role } = useAuth();
  const { toast } = useToast();
  const canEdit = role === "admin" || role === "manager";

  const [vehicleTypes, setVehicleTypes] = useState<VehicleType[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [servicePrices, setServicePrices] = useState<ServicePrice[]>([]);
  const [extras, setExtras] = useState<Extra[]>([]);
  const [loading, setLoading] = useState(true);

  // Price edit dialog
  const [priceDialogOpen, setPriceDialogOpen] = useState(false);
  const [editServiceId, setEditServiceId] = useState("");
  const [editVehicleTypeId, setEditVehicleTypeId] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editPriceId, setEditPriceId] = useState<string | null>(null);

  // Extra edit dialog
  const [extraDialogOpen, setExtraDialogOpen] = useState(false);
  const [editExtra, setEditExtra] = useState<Extra | null>(null);
  const [extraName, setExtraName] = useState("");
  const [extraPrice, setExtraPrice] = useState("");

  // Service add dialog
  const [serviceDialogOpen, setServiceDialogOpen] = useState(false);
  const [newServiceName, setNewServiceName] = useState("");

  // Vehicle type add dialog
  const [vtDialogOpen, setVtDialogOpen] = useState(false);
  const [newVtName, setNewVtName] = useState("");

  // Extra add dialog
  const [addExtraDialogOpen, setAddExtraDialogOpen] = useState(false);
  const [newExtraName, setNewExtraName] = useState("");
  const [newExtraPrice, setNewExtraPrice] = useState("");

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

  // --- Service Prices ---
  const openPriceEdit = (serviceId: string, vehicleTypeId: string) => {
    if (!canEdit) return;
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
      await supabase.from("service_prices").insert({ service_id: editServiceId, vehicle_type_id: editVehicleTypeId, price });
    }
    setPriceDialogOpen(false);
    fetchAll();
    toast({ title: "Price saved" });
  };

  // --- Services ---
  const toggleServiceActive = async (id: string, active: boolean) => {
    await supabase.from("services").update({ active: !active }).eq("id", id);
    fetchAll();
  };

  const handleAddService = async () => {
    if (!newServiceName.trim()) return;
    await supabase.from("services").insert({ name: newServiceName.trim() });
    setServiceDialogOpen(false);
    setNewServiceName("");
    fetchAll();
    toast({ title: "Service added" });
  };

  // --- Vehicle Types ---
  const toggleVtActive = async (id: string, active: boolean) => {
    await supabase.from("vehicle_types").update({ active: !active }).eq("id", id);
    fetchAll();
  };

  const handleAddVt = async () => {
    if (!newVtName.trim()) return;
    await supabase.from("vehicle_types").insert({ name: newVtName.trim() });
    setVtDialogOpen(false);
    setNewVtName("");
    fetchAll();
    toast({ title: "Vehicle type added" });
  };

  // --- Extras ---
  const toggleExtraActive = async (id: string, active: boolean) => {
    await supabase.from("extras").update({ active: !active }).eq("id", id);
    fetchAll();
  };

  const openExtraEdit = (extra: Extra) => {
    setEditExtra(extra);
    setExtraName(extra.name);
    setExtraPrice(String(extra.price));
    setExtraDialogOpen(true);
  };

  const handleSaveExtra = async () => {
    if (!editExtra) return;
    const price = parseFloat(extraPrice);
    if (!extraName.trim() || isNaN(price)) return;
    await supabase.from("extras").update({ name: extraName.trim(), price }).eq("id", editExtra.id);
    setExtraDialogOpen(false);
    fetchAll();
    toast({ title: "Extra updated" });
  };

  const handleAddExtra = async () => {
    const price = parseFloat(newExtraPrice);
    if (!newExtraName.trim() || isNaN(price)) return;
    await supabase.from("extras").insert({ name: newExtraName.trim(), price });
    setAddExtraDialogOpen(false);
    setNewExtraName("");
    setNewExtraPrice("");
    fetchAll();
    toast({ title: "Extra added" });
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <h1 className="text-2xl font-bold">Pricing</h1>
          <Card className="animate-pulse"><CardContent className="p-6"><div className="h-32 bg-muted rounded" /></CardContent></Card>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Pricing</h1>

        <Tabs defaultValue="prices" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="services">Services</TabsTrigger>
            <TabsTrigger value="vehicles">Vehicles</TabsTrigger>
            <TabsTrigger value="extras">Extras</TabsTrigger>
            <TabsTrigger value="prices">Prices</TabsTrigger>
          </TabsList>

          {/* ---- Services Tab ---- */}
          <TabsContent value="services" className="space-y-3 mt-4">
            {canEdit && (
              <Button onClick={() => setServiceDialogOpen(true)} size="sm" className="gap-2">
                <Plus className="h-4 w-4" /> Add Service
              </Button>
            )}
            {services.map(sv => (
              <Card key={sv.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-semibold">{sv.name}</p>
                    <p className="text-xs text-muted-foreground">{sv.active ? "Active" : "Inactive"}</p>
                  </div>
                  {canEdit && (
                    <Switch checked={sv.active} onCheckedChange={() => toggleServiceActive(sv.id, sv.active)} />
                  )}
                  {!canEdit && (
                    <span className={`text-sm font-medium ${sv.active ? "text-success" : "text-muted-foreground"}`}>
                      {sv.active ? "Active" : "Inactive"}
                    </span>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          {/* ---- Vehicle Types Tab ---- */}
          <TabsContent value="vehicles" className="space-y-3 mt-4">
            {canEdit && (
              <Button onClick={() => setVtDialogOpen(true)} size="sm" className="gap-2">
                <Plus className="h-4 w-4" /> Add Vehicle Type
              </Button>
            )}
            {vehicleTypes.map(vt => (
              <Card key={vt.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-semibold">{vt.name}</p>
                    <p className="text-xs text-muted-foreground">{vt.active ? "Active" : "Inactive"}</p>
                  </div>
                  {canEdit && (
                    <Switch checked={vt.active} onCheckedChange={() => toggleVtActive(vt.id, vt.active)} />
                  )}
                  {!canEdit && (
                    <span className={`text-sm font-medium ${vt.active ? "text-success" : "text-muted-foreground"}`}>
                      {vt.active ? "Active" : "Inactive"}
                    </span>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          {/* ---- Extras Tab ---- */}
          <TabsContent value="extras" className="space-y-3 mt-4">
            {canEdit && (
              <Button onClick={() => setAddExtraDialogOpen(true)} size="sm" className="gap-2">
                <Plus className="h-4 w-4" /> Add Extra
              </Button>
            )}
            {extras.map(extra => (
              <Card key={extra.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <div>
                      <p className="font-semibold">{extra.name}</p>
                      <p className="text-sm text-muted-foreground">{extra.active ? "Active" : "Inactive"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <p className="text-xl font-bold text-primary">R{extra.price}</p>
                    {canEdit && (
                      <>
                        <Button variant="ghost" size="icon" onClick={() => openExtraEdit(extra)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Switch checked={extra.active} onCheckedChange={() => toggleExtraActive(extra.id, extra.active)} />
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          {/* ---- Service Prices Grid Tab ---- */}
          <TabsContent value="prices" className="mt-4">
            <Card>
              <CardContent className="p-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-3 font-semibold text-muted-foreground">Vehicle \ Service</th>
                      {services.filter(s => s.active).map(sv => (
                        <th key={sv.id} className="text-center p-3 font-semibold">{sv.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {vehicleTypes.filter(v => v.active).map(vt => (
                      <tr key={vt.id} className="border-b last:border-0">
                        <td className="p-3 font-medium">{vt.name}</td>
                        {services.filter(s => s.active).map(sv => {
                          const sp = servicePrices.find(p => p.service_id === sv.id && p.vehicle_type_id === vt.id);
                          return (
                            <td key={sv.id} className="text-center p-3">
                              {canEdit ? (
                                <button
                                  onClick={() => openPriceEdit(sv.id, vt.id)}
                                  className="inline-flex items-center justify-center rounded-lg border-2 border-dashed border-border px-3 py-2 font-bold text-primary transition-colors hover:border-primary hover:bg-primary/5 touch-target min-w-[80px]"
                                >
                                  {sp ? `R${sp.price}` : "Set"}
                                </button>
                              ) : (
                                <span className="font-bold text-primary">{sp ? `R${sp.price}` : "—"}</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Price edit dialog */}
        <Dialog open={priceDialogOpen} onOpenChange={setPriceDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Set Price</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              {services.find(s => s.id === editServiceId)?.name} × {vehicleTypes.find(v => v.id === editVehicleTypeId)?.name}
            </p>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Price (R)</Label>
                <Input type="number" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} className="touch-target" autoFocus />
              </div>
              <Button onClick={handleSavePrice} className="w-full touch-target">Save Price</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Extra edit dialog */}
        <Dialog open={extraDialogOpen} onOpenChange={setExtraDialogOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Edit Extra</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input value={extraName} onChange={(e) => setExtraName(e.target.value)} className="touch-target" />
              </div>
              <div className="space-y-2">
                <Label>Price (R)</Label>
                <Input type="number" value={extraPrice} onChange={(e) => setExtraPrice(e.target.value)} className="touch-target" />
              </div>
              <Button onClick={handleSaveExtra} className="w-full touch-target">Save</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Add service dialog */}
        <Dialog open={serviceDialogOpen} onOpenChange={setServiceDialogOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Add Service</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input value={newServiceName} onChange={(e) => setNewServiceName(e.target.value)} className="touch-target" autoFocus />
              </div>
              <Button onClick={handleAddService} className="w-full touch-target">Add</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Add vehicle type dialog */}
        <Dialog open={vtDialogOpen} onOpenChange={setVtDialogOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Add Vehicle Type</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input value={newVtName} onChange={(e) => setNewVtName(e.target.value)} className="touch-target" autoFocus />
              </div>
              <Button onClick={handleAddVt} className="w-full touch-target">Add</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Add extra dialog */}
        <Dialog open={addExtraDialogOpen} onOpenChange={setAddExtraDialogOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Add Extra</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input value={newExtraName} onChange={(e) => setNewExtraName(e.target.value)} className="touch-target" autoFocus />
              </div>
              <div className="space-y-2">
                <Label>Price (R)</Label>
                <Input type="number" value={newExtraPrice} onChange={(e) => setNewExtraPrice(e.target.value)} className="touch-target" />
              </div>
              <Button onClick={handleAddExtra} className="w-full touch-target">Add</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
