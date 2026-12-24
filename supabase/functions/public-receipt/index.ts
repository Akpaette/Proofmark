import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const url = new URL(req.url);
  const publicToken = url.searchParams.get('token');
  const passportToken = url.searchParams.get('passport');

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(supabaseUrl, serviceRoleKey);

  if (publicToken) {
    const { data: sale, error } = await admin
      .from('sales')
      .select('id, receipt_number, customer_name_snapshot, currency, subtotal_amount, discount_amount, tax_amount, total_amount, payment_method, payment_status, notes, issued_at, retailer_id')
      .eq('public_token', publicToken)
      .maybeSingle();

    if (error || !sale) {
      return new Response(JSON.stringify({ error: 'Receipt not found' }), { status: 404, headers: corsHeaders });
    }

    const [{ data: retailer }, { data: items }, { data: adjustments }] = await Promise.all([
      admin.from('retailers').select('business_name, phone, email, address, logo_url, receipt_footer_message').eq('id', sale.retailer_id).single(),
      admin.from('sale_items').select('id, product_name_snapshot, brand_snapshot, model_snapshot, serial_or_reference, verification_source, quantity, unit_price, line_total, warranty_duration_months, passport_token, image_url_snapshot').eq('sale_id', sale.id),
      admin.from('receipt_adjustments').select('id, adjustment_type, amount, reason, reference_number, created_at').eq('sale_id', sale.id),
    ]);

    return new Response(
      JSON.stringify({ sale, retailer, items: items ?? [], adjustments: adjustments ?? [] }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  if (passportToken) {
    const { data: item, error } = await admin
      .from('sale_items')
      .select('*')
      .eq('passport_token', passportToken)
      .maybeSingle();
    if (error || !item) {
      return new Response(JSON.stringify({ error: 'Passport not found' }), { status: 404, headers: corsHeaders });
    }

    const [{ data: warranty }, { data: events }, { data: retailer }] = await Promise.all([
      admin.from('warranties').select('*').eq('sale_item_id', item.id).maybeSingle(),
      admin.from('product_activity_events').select('*').eq('sale_item_id', item.id).order('created_at', { ascending: true }),
      admin.from('retailers').select('business_name, phone, email, address, logo_url').eq('id', item.retailer_id).single(),
    ]);

    return new Response(
      JSON.stringify({ item, warranty, events: events ?? [], retailer }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  return new Response(JSON.stringify({ error: 'Provide token or passport query parameter' }), {
    status: 400,
    headers: corsHeaders,
  });
});
