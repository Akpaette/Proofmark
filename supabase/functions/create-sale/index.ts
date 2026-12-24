import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SaleItemInput {
  productId?: string | null;
  productName: string;
  brand?: string | null;
  model?: string | null;
  category?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  serialOrReference?: string | null;
  quantity: number;
  unitPrice: number;
  discountAmount?: number;
  warrantyDurationMonths?: number;
}

interface CreateSalePayload {
  retailerId: string;
  customerName: string;
  customerWhatsapp?: string | null;
  customerEmail?: string | null;
  channels: Array<'whatsapp' | 'email'>;
  paymentMethod: 'cash' | 'mobile_money' | 'card' | 'bank_transfer' | 'other';
  discountAmount?: number;
  taxRatePercent?: number;
  notes?: string | null;
  items: SaleItemInput[];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), { status: 401, headers: corsHeaders });
    }

    const payload = (await req.json()) as CreateSalePayload;
    if (!payload.retailerId || !payload.customerName || !payload.items?.length) {
      return new Response(JSON.stringify({ error: 'Missing required sale fields' }), { status: 400, headers: corsHeaders });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: member } = await admin
      .from('retailer_members')
      .select('id')
      .eq('retailer_id', payload.retailerId)
      .eq('user_id', userData.user.id)
      .maybeSingle();
    if (!member) {
      return new Response(JSON.stringify({ error: 'Forbidden: not a member of this retailer' }), { status: 403, headers: corsHeaders });
    }

    const { data: retailer, error: retailerErr } = await admin
      .from('retailers')
      .select('*')
      .eq('id', payload.retailerId)
      .single();
    if (retailerErr || !retailer) {
      return new Response(JSON.stringify({ error: 'Retailer not found' }), { status: 404, headers: corsHeaders });
    }

    // Upsert customer record scoped to retailer
    let customerId: string | null = null;
    if (payload.customerEmail || payload.customerWhatsapp) {
      const { data: existingCustomer } = await admin
        .from('customers')
        .select('id')
        .eq('retailer_id', payload.retailerId)
        .or(
          [
            payload.customerEmail ? `email.eq.${payload.customerEmail}` : null,
            payload.customerWhatsapp ? `whatsapp_phone.eq.${payload.customerWhatsapp}` : null,
          ]
            .filter(Boolean)
            .join(',')
        )
        .limit(1)
        .maybeSingle();

      if (existingCustomer) {
        customerId = existingCustomer.id;
      } else {
        const { data: createdCustomer } = await admin
          .from('customers')
          .insert({
            retailer_id: payload.retailerId,
            full_name: payload.customerName,
            whatsapp_phone: payload.customerWhatsapp ?? null,
            email: payload.customerEmail ?? null,
          })
          .select('id')
          .single();
        customerId = createdCustomer?.id ?? null;
      }
    }

    // Compute exact totals server-side
    const computedItems = payload.items.map((item) => {
      const qty = Math.max(1, Math.floor(item.quantity));
      const unit = Math.max(0, Number(item.unitPrice));
      const disc = Math.max(0, Number(item.discountAmount ?? 0));
      const lineTotal = Math.max(0, Number((qty * unit - disc).toFixed(2)));
      const warrantyMonths =
        typeof item.warrantyDurationMonths === 'number'
          ? item.warrantyDurationMonths
          : retailer.default_warranty_months;
      return { ...item, quantity: qty, unitPrice: unit, discountAmount: disc, lineTotal, warrantyMonths };
    });

    const subtotal = Number(
      computedItems.reduce((acc, i) => acc + i.quantity * i.unitPrice, 0).toFixed(2)
    );
    const itemsDiscount = Number(
      computedItems.reduce((acc, i) => acc + i.discountAmount, 0).toFixed(2)
    );
    const orderDiscount = Math.max(0, Number(payload.discountAmount ?? 0));
    const totalDiscount = Number((itemsDiscount + orderDiscount).toFixed(2));
    const taxRate = Number(payload.taxRatePercent ?? retailer.tax_rate_percent ?? 0);
    const taxableBase = Math.max(0, subtotal - totalDiscount);
    const taxAmount = Number(((taxableBase * taxRate) / 100).toFixed(2));
    const totalAmount = Number((taxableBase + taxAmount).toFixed(2));

    const { data: receiptNumber, error: seqErr } = await admin.rpc('allocate_receipt_number', {
      target_retailer_id: payload.retailerId,
    });
    if (seqErr || !receiptNumber) {
      throw new Error('Failed to allocate receipt number');
    }

    const { data: sale, error: saleErr } = await admin
      .from('sales')
      .insert({
        retailer_id: payload.retailerId,
        customer_id: customerId,
        created_by: userData.user.id,
        receipt_number: receiptNumber,
        customer_name_snapshot: payload.customerName,
        customer_whatsapp_snapshot: payload.customerWhatsapp ?? null,
        customer_email_snapshot: payload.customerEmail ?? null,
        currency: retailer.currency,
        subtotal_amount: subtotal,
        discount_amount: totalDiscount,
        tax_amount: taxAmount,
        total_amount: totalAmount,
        payment_method: payload.paymentMethod,
        payment_status: 'paid',
        notes: payload.notes ?? null,
      })
      .select('*')
      .single();
    if (saleErr || !sale) throw new Error(saleErr?.message ?? 'Failed to create sale');

    const startDate = new Date();
    const startIso = startDate.toISOString().slice(0, 10);

    for (const item of computedItems) {
      const { data: saleItem, error: itemErr } = await admin
        .from('sale_items')
        .insert({
          sale_id: sale.id,
          retailer_id: payload.retailerId,
          product_id: item.productId ?? null,
          product_name_snapshot: item.productName,
          brand_snapshot: item.brand ?? null,
          model_snapshot: item.model ?? null,
          category_snapshot: item.category ?? null,
          description_snapshot: item.description ?? null,
          image_url_snapshot: item.imageUrl ?? null,
          serial_or_reference: item.serialOrReference ?? null,
          verification_source: 'retailer_recorded',
          quantity: item.quantity,
          unit_price: item.unitPrice,
          discount_amount: item.discountAmount,
          line_total: item.lineTotal,
          warranty_duration_months: item.warrantyMonths,
        })
        .select('*')
        .single();
      if (itemErr || !saleItem) throw new Error(itemErr?.message ?? 'Failed to create sale item');

      const expiry = new Date(startDate);
      expiry.setMonth(expiry.getMonth() + item.warrantyMonths);

      await admin.from('warranties').insert({
        sale_item_id: saleItem.id,
        sale_id: sale.id,
        retailer_id: payload.retailerId,
        customer_id: customerId,
        start_date: startIso,
        expiry_date: expiry.toISOString().slice(0, 10),
        status: item.warrantyMonths > 0 ? 'active' : 'expired',
        coverage_terms: `${item.warrantyMonths}-month retailer-recorded warranty`,
      });

      await admin.from('product_activity_events').insert([
        {
          sale_item_id: saleItem.id,
          retailer_id: payload.retailerId,
          event_type: 'purchased',
          title: 'Purchased & Recorded',
          description: `Receipt ${sale.receipt_number} issued by ${retailer.business_name}.`,
          actor_label: retailer.business_name,
        },
        {
          sale_item_id: saleItem.id,
          retailer_id: payload.retailerId,
          event_type: 'warranty_activated',
          title: 'Warranty Activated',
          description: `${item.warrantyMonths} months coverage starting ${startIso}.`,
          actor_label: 'Proofmark System',
        },
      ]);
    }

    // Queue idempotent deliveries without rolling back the saved sale if delivery fails
    const deliveries: Array<{ channel: string; status: string; error?: string }> = [];
    for (const channel of payload.channels ?? []) {
      const recipient =
        channel === 'whatsapp' ? payload.customerWhatsapp : payload.customerEmail;
      if (!recipient) continue;
      const idempotencyKey = `${sale.id}:${channel}:${recipient}`;
      const { error: delErr } = await admin.from('receipt_deliveries').upsert(
        {
          sale_id: sale.id,
          retailer_id: payload.retailerId,
          channel,
          recipient,
          status: 'queued',
          idempotency_key: idempotencyKey,
        },
        { onConflict: 'idempotency_key', ignoreDuplicates: true }
      );
      deliveries.push({
        channel,
        status: delErr ? 'failed' : 'queued',
        error: delErr?.message,
      });
    }

    return new Response(
      JSON.stringify({
        saleId: sale.id,
        receiptNumber: sale.receipt_number,
        publicToken: sale.public_token,
        deliveries,
      }),
      { status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Sale creation failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
