import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useCurrentShift } from "@/hooks/useCurrentShift";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Check, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

const paymentMethods = ["Cash", "GCash", "Card"];

interface VehicleType { id: string; name: string; }
interface Service { id: string; name: string; }
interface ServicePrice { id: string; service_id: string; vehicle_type_id: string; price: number; }
interface Extra { id: string; name: string; price: number; }

export default function NewSale() {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { shift: openShift, loading: shiftLoading } = useCurrentShift();
  const [vehicleTypes, setVehicleTypes] = useState<VehicleType[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [servicePrices, setServicePrices] = useState<ServicePrice[]>([]);
  const [extras, setExtras] = useState<Extra[]>([]);

  const [selectedVehicleType, setSelectedVehicleType] = useState<VehicleType | null>(null);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedExtras, setSelectedExtras] = useState<Set<string>>(new Set());
  const [plate, setPlate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [discount, setDiscount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    Promise.all([
      supabase.from("vehicle_types").select("*").eq("active", true),
      supabase.from("services").select("*").eq("active", true),
      supabase.from("service_prices").select("*"),
      supabase.from("extras").select("*").eq("active", true),
    ]).then(([vt, sv, sp, ex]) => {
      if (vt.data) setVehicleTypes(vt.data);
      if (sv.data) setServices(sv.data);
      if (sp.data) setServicePrices(sp.data.map(s => ({ ...s, price: Number(s.price) })));
      if (ex.data) setExtras(ex.data.map(e => ({ ...e, price: Number(e.price) })));
    });
  }, []);

  const getServicePrice = () => {
    if (!selectedService || !selectedVehicleType) return 0;
    const sp = servicePrices.find(
      p => p.service_id === selectedService.id && p.vehicle_type_id === selectedVehicleType.id
    );
    return sp?.price || 0;
  };

  const extrasTotal = extras
    .filter(e => selectedExtras.has(e.id))
    .reduce((sum, e) => sum + e.price, 0);

  const subtotal = getServicePrice() + extrasTotal;
  const total = Math.max(0, subtotal - discount);

  const toggleExtra = (id: string) => {
    setSelectedExtras(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleSubmit = async () => {
    if (!selectedService || !selectedVehicleType || !user) return;
    setIsSubmitting(true);

    const { data: sale, error } = await supabase.from("sales").insert({
      cashier_id: user.id,
      service_id: selectedService.id,
      vehicle_type_id: selectedVehicleType.id,
      shift_id: openShift?.id || null,
      plate: plate || null,
      subtotal,
      discount,
      total,
      payment_method: paymentMethod.toLowerCase(),
    }).select("id").single();

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      setIsSubmitting(false);
      return;
    }

    // Insert sale extras
    if (sale && selectedExtras.size > 0) {
      const extraRows = Array.from(selectedExtras).map(extra_id => ({
        sale_id: sale.id,
        extra_id,
        qty: 1,
      }));
      await supabase.from("sale_extras").insert(extraRows);
    }

    setIsSubmitting(false);
    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
      setSelectedService(null);
      setSelectedExtras(new Set());
      setPlate("");
      setDiscount(0);
    }, 1500);
  };

  if (shiftLoading) {
    return (
      <AppLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </AppLayout>
    );
  }

  if (!openShift) {
    const canOpen = role === "admin" || role === "manager";
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] animate-fade-in">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted mb-4">
            <Clock className="h-10 w-10 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-bold mb-2">No open shift</h2>
          <p className="text-muted-foreground text-center mb-6">
            {canOpen ? "Open a shift first to start recording sales." : "Waiting for manager to open day."}
          </p>
          {canOpen && (
            <Button onClick={() => navigate("/shifts")} size="lg" className="touch-target text-lg font-bold px-12">
              Go to Shifts
            </Button>
          )}
        </div>
      </AppLayout>
    );
  }

  if (success) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] animate-fade-in">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-success">
            <Check className="h-10 w-10 text-success-foreground" />
          </div>
          <h2 className="mt-4 text-2xl font-bold">Sale Recorded!</h2>
          <p className="text-muted-foreground">₱{total.toLocaleString()}</p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 max-w-lg mx-auto">
        <h1 className="text-2xl font-bold">New Sale</h1>

        {/* Vehicle type */}
        <div className="space-y-3">
          <Label className="text-base font-semibold">Vehicle Type</Label>
          <div className="flex flex-wrap gap-2">
            {vehicleTypes.map((v) => (
              <Button
                key={v.id}
                variant={selectedVehicleType?.id === v.id ? "default" : "outline"}
                onClick={() => setSelectedVehicleType(v)}
                className="touch-target"
              >
                {v.name}
              </Button>
            ))}
          </div>
        </div>

        {/* Service selection */}
        <div className="space-y-3">
          <Label className="text-base font-semibold">Select Service</Label>
          <div className="grid grid-cols-2 gap-3">
            {services.map((service) => {
              const price = selectedVehicleType
                ? servicePrices.find(p => p.service_id === service.id && p.vehicle_type_id === selectedVehicleType.id)?.price
                : null;
              return (
                <button
                  key={service.id}
                  onClick={() => setSelectedService(service)}
                  className={cn(
                    "flex flex-col items-start rounded-xl border-2 p-4 text-left transition-all touch-target",
                    selectedService?.id === service.id
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <span className="font-semibold">{service.name}</span>
                  <span className="text-lg font-bold text-primary">
                    {price != null ? `₱${price}` : "Select vehicle"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Extras */}
        {extras.length > 0 && (
          <div className="space-y-3">
            <Label className="text-base font-semibold">Extras</Label>
            <div className="space-y-2">
              {extras.map((extra) => (
                <label
                  key={extra.id}
                  className={cn(
                    "flex items-center justify-between rounded-xl border-2 p-3 cursor-pointer transition-all",
                    selectedExtras.has(extra.id) ? "border-primary bg-primary/5" : "border-border"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <Checkbox
                      checked={selectedExtras.has(extra.id)}
                      onCheckedChange={() => toggleExtra(extra.id)}
                    />
                    <span className="font-medium">{extra.name}</span>
                  </div>
                  <span className="font-bold text-primary">₱{extra.price}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Plate */}
        <div className="space-y-2">
          <Label className="text-base font-semibold">Plate Number (optional)</Label>
          <Input
            value={plate}
            onChange={(e) => setPlate(e.target.value.toUpperCase())}
            placeholder="ABC 1234"
            className="touch-target uppercase"
          />
        </div>

        {/* Discount */}
        <div className="space-y-2">
          <Label className="text-base font-semibold">Discount (₱)</Label>
          <Input
            type="number"
            value={discount || ""}
            onChange={(e) => setDiscount(Number(e.target.value) || 0)}
            placeholder="0"
            className="touch-target"
          />
        </div>

        {/* Payment method */}
        <div className="space-y-3">
          <Label className="text-base font-semibold">Payment Method</Label>
          <div className="flex gap-2">
            {paymentMethods.map((m) => (
              <Button
                key={m}
                variant={paymentMethod === m ? "default" : "outline"}
                onClick={() => setPaymentMethod(m)}
                className="flex-1 touch-target"
              >
                {m}
              </Button>
            ))}
          </div>
        </div>

        {/* Summary */}
        {selectedService && selectedVehicleType && (
          <Card className="animate-fade-in">
            <CardContent className="p-4 space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Service</span>
                <span className="font-medium">{selectedService.name} — ₱{getServicePrice()}</span>
              </div>
              {extrasTotal > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Extras</span>
                  <span className="font-medium">₱{extrasTotal}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between text-destructive">
                  <span>Discount</span>
                  <span>-₱{discount}</span>
                </div>
              )}
              <div className="flex justify-between border-t pt-2 mt-2">
                <span className="font-bold">Total</span>
                <span className="text-2xl font-bold text-primary">₱{total}</span>
              </div>
            </CardContent>
          </Card>
        )}

        <Button
          onClick={handleSubmit}
          disabled={!selectedService || !selectedVehicleType || isSubmitting}
          className="w-full touch-target text-lg font-bold"
          size="lg"
        >
          {isSubmitting ? "Recording..." : "Record Sale"}
        </Button>
      </div>
    </AppLayout>
  );
}
