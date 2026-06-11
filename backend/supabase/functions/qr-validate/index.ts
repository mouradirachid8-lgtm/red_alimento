import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { jwtVerify } from "npm:jose@5.9.6"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

serve(async (req) => {
  // Manejo de CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: { message: "Method not allowed" } }),
      { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }

  try {
    const authHeader = req.headers.get("Authorization")
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: { message: "Missing Authorization header" } }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Leer el body de la petición
    const { lot_id, qr_payload } = await req.json()
    if (!lot_id || !qr_payload) {
      return new Response(
        JSON.stringify({ error: { message: "Missing lot_id or qr_payload" } }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Inicializar cliente Supabase del usuario
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    )

    // Obtener usuario autenticado y validar rol
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: { message: "Invalid user token", details: userError } }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    const { data: profile, error: profileError } = await supabaseClient
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single()

    if (profileError || !profile) {
      return new Response(
        JSON.stringify({ error: { message: "User profile not found", details: profileError } }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    if (profile.role !== "pollinator") {
      return new Response(
        JSON.stringify({ error: { message: "Only users with role 'pollinator' can validate deliveries" } }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Verificar el JWT del código QR
    const jwtSecret = Deno.env.get("JWT_SECRET") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
    if (!jwtSecret) {
      throw new Error("Neither JWT_SECRET nor SUPABASE_SERVICE_ROLE_KEY environment variable is set")
    }

    let decodedPayload: any
    try {
      const encoder = new TextEncoder()
      const secretKey = encoder.encode(jwtSecret)
      const { payload } = await jwtVerify(qr_payload, secretKey)
      decodedPayload = payload
    } catch (err: any) {
      return new Response(
        JSON.stringify({ error: { message: "Invalid or expired QR token", details: err.message } }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    const receptorId = decodedPayload.receptor_id
    if (!receptorId) {
      return new Response(
        JSON.stringify({ error: { message: "Invalid QR payload structure" } }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Inicializar cliente Supabase Admin (service_role) para poder actualizar sin restricciones de RLS
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    )

    // Buscar la reclamación activa asociada a este lote
    const { data: claim, error: claimError } = await supabaseAdmin
      .from("claims")
      .select("*")
      .eq("lot_id", lot_id)
      .is("cancelled_at", null)
      .is("delivered_at", null)
      .single()

    if (claimError || !claim) {
      return new Response(
        JSON.stringify({ error: { message: "Claim not found for this lot", details: claimError } }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Validaciones de la reclamación
    if (claim.pollinator_id !== user.id) {
      return new Response(
        JSON.stringify({ error: { message: "You are not the pollinator assigned to this lot" } }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    if (claim.receptor_id !== receptorId) {
      return new Response(
        JSON.stringify({ error: { message: "This lot is claimed for a different receptor than the one in the QR code" } }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    if (claim.delivered_at) {
      return new Response(
        JSON.stringify({ error: { message: "This claim is already marked as delivered" } }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    if (claim.cancelled_at) {
      return new Response(
        JSON.stringify({ error: { message: "This claim has been cancelled" } }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Verificar el estado del lote en la tabla lots
    const { data: lot, error: lotError } = await supabaseAdmin
      .from("lots")
      .select("*")
      .eq("id", lot_id)
      .single()

    if (lotError || !lot) {
      return new Response(
        JSON.stringify({ error: { message: "Lot not found", details: lotError } }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    if (lot.status !== "claimed") {
      return new Response(
        JSON.stringify({ error: { message: "Lot must be in 'claimed' status to be delivered", current_status: lot.status } }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Transacción lógica: marcar lote como delivered y claim como delivered
    const nowStr = new Date().toISOString()
    
    // 1. Actualizar tabla claims
    const { error: updateClaimError } = await supabaseAdmin
      .from("claims")
      .update({ delivered_at: nowStr })
      .eq("id", claim.id)

    if (updateClaimError) {
      throw new Error(`Failed to update claim status: ${updateClaimError.message}`)
    }

    // 2. Actualizar tabla lots
    const { data: updatedLot, error: updateLotError } = await supabaseAdmin
      .from("lots")
      .update({ status: "delivered" })
      .eq("id", lot_id)
      .select()
      .single()

    if (updateLotError) {
      // Revertir claims en caso de fallo? Al no haber transacciones cruzadas SQL en API directa, lanzamos error
      throw new Error(`Failed to update lot status: ${updateLotError.message}`)
    }

    return new Response(
      JSON.stringify({
        message: "Delivery validated successfully",
        lot: updatedLot,
        delivered_at: nowStr,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: { message: error.message || "Internal Server Error" } }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})
