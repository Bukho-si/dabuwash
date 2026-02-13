import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Check, Car } from "lucide-react";
import { cn } from "@/lib/utils";

const vehicleTypes = ["Sedan", "SUV", "Van", "Motorcycle", "Truck"];
const paymentMethods = ["Cash", "GCash", "Card"];

interface Service {
  id: string;
  name: string;
  price: number;
  category: string;
}

export default function NewSale() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [services, setServices] = useState<Service[]>([]);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [vehicleType, setVehicleType] = useState("Sedan");
  const [plateNumber, setPlateNumber] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    supabase.from("services").select("*").eq("is_active", true).then(({ data }) => {
      if (data) setServices(data.map(s => ({ ...s, price: Number(s.price) })));
    });
  }, []);

  const handleSubmit = async () => {
    if (!selectedService || !user) return;
    setIsSubmitting(true);

    const { error } = await supabase.from("sales").insert({
      cashier_id: user.id,
      service_id: selectedService.id,
      vehicle_type: vehicleType.toLowerCase(),
      plate_number: plateNumber || null,
      amount: selectedService.price,
      payment_method: paymentMethod.toLowerCase(),
    });

    setIsSubmitting(false);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setSelectedService(null);
        setPlateNumber("");
      }, 1500);
    }
  };

  if (success) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] animate-fade-in">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-success">
            <Check className="h-10 w-10 text-success-foreground" />
          </div>
          <h2 className="mt-4 text-2xl font-bold">Sale Recorded!</h2>
          <p className="text-muted-foreground">₱{selectedService?.price.toLocaleString()}</p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 max-w-lg mx-auto">
        <h1 className="text-2xl font-bold">New Sale</h1>

        {/* Service selection */}
        <div className="space-y-3">
          <Label className="text-base font-semibold">Select Service</Label>
          <div className="grid grid-cols-2 gap-3">
            {services.map((service) => (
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
                <span className="text-lg font-bold text-primary">₱{service.price}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Vehicle type */}
        <div className="space-y-3">
          <Label className="text-base font-semibold">Vehicle Type</Label>
          <div className="flex flex-wrap gap-2">
            {vehicleTypes.map((v) => (
              <Button
                key={v}
                variant={vehicleType === v ? "default" : "outline"}
                size="sm"
                onClick={() => setVehicleType(v)}
                className="touch-target"
              >
                {v}
              </Button>
            ))}
          </div>
        </div>

        {/* Plate number */}
        <div className="space-y-2">
          <Label className="text-base font-semibold">Plate Number (optional)</Label>
          <Input
            value={plateNumber}
            onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
            placeholder="ABC 1234"
            className="touch-target uppercase"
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

        {/* Summary & Submit */}
        {selectedService && (
          <Card className="animate-fade-in">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold">{selectedService.name}</p>
                  <p className="text-sm text-muted-foreground">{vehicleType} · {paymentMethod}</p>
                </div>
                <p className="text-2xl font-bold text-primary">₱{selectedService.price}</p>
              </div>
            </CardContent>
          </Card>
        )}

        <Button
          onClick={handleSubmit}
          disabled={!selectedService || isSubmitting}
          className="w-full touch-target text-lg font-bold"
          size="lg"
        >
          {isSubmitting ? "Recording..." : "Record Sale"}
        </Button>
      </div>
    </AppLayout>
  );
}
