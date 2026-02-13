-- Allow managers and admins to update sales (for void/refund)
CREATE POLICY "Manager/Admin can update sales"
ON public.sales
FOR UPDATE
USING (
  has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)
);