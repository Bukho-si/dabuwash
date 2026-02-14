DROP POLICY "Admin can manage services" ON public.services;
CREATE POLICY "Admin/Manager can manage services" ON public.services
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

DROP POLICY "Admin can manage vehicle_types" ON public.vehicle_types;
CREATE POLICY "Admin/Manager can manage vehicle_types" ON public.vehicle_types
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

DROP POLICY "Admin can manage extras" ON public.extras;
CREATE POLICY "Admin/Manager can manage extras" ON public.extras
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

DROP POLICY "Admin can manage service_prices" ON public.service_prices;
CREATE POLICY "Admin/Manager can manage service_prices" ON public.service_prices
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));