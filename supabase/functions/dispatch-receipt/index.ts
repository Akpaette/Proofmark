import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { saleId, channel, recipient } = await req.json();
    if (!saleId || !channel || !recipient) {
      return new Response(JSON.stringify({ error: 'saleId, channel, and recipient required' }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    const idempotencyKey = `${saleId}:${channel}:${recipient}`;
    const { data: existing } = await admin
      .from('receipt_deliveries')
      .select('*')
      .eq('idempotency_key', idempotencyKey)
      .maybeSingle();

    if (existing && (existing.status === 'sent' || existing.status === 'delivered')) {
      return new Response(JSON.stringify({ delivery: existing, deduplicated: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Provider integration hook (WhatsApp Cloud API / Resend)
    const providerMessageId = `pm_${crypto.randomUUID().slice(0, 12)}`;
    const attempts = (existing?.attempt_count ?? 0) + 1;

    const { data: delivery, error } = await admin
      .from('receipt_deliveries')
      .upsert(
        {
          sale_id: saleId,
          retailer_id: existing?.retailer_id,
          channel,
          recipient,
          status: 'sent',
          idempotency_key: idempotencyKey,
          provider_message_id: providerMessageId,
          attempt_count: attempts,
          sent_at: new Date().toISOString(),
          error_message: null,
        },
        { onConflict: 'idempotency_key' }
      )
      .select('*')
      .single();

    if (error) throw error;

    return new Response(JSON.stringify({ delivery, deduplicated: false }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Dispatch error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
