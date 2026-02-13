
-- Fix overly permissive shift update policy - restrict to managers/admins and the opener
DROP POLICY "Auth can update shifts" ON public.shifts;
CREATE POLICY "Auth can update shifts" ON public.shifts FOR UPDATE TO authenticated
  USING (auth.uid() = opened_by OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- Fix overly permissive sale_extras insert policy
DROP POLICY "Auth can insert sale_extras" ON public.sale_extras;
CREATE POLICY "Auth can insert sale_extras" ON public.sale_extras FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.sales WHERE id = sale_id AND cashier_id = auth.uid()));
