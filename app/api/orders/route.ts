
import {getCopy} from "@/i18n/server";
import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { CheckoutError, getCheckoutQuote, parseCheckoutItems } from "@/lib/checkout";
import { getLocale } from "next-intl/server";
import { createTestOrder } from "@/lib/test-checkout";
import { getCheckoutUser } from "@/lib/checkout-user";

export const runtime = "nodejs";
const requestKey = /^[a-f0-9]{64}$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+[1-9][0-9]{7,14}$/;

async function findOwnedOrder(keyHash: string, buyerId: string) {
  const { rows } = await getDb().query<{ order_reference: string }>(
    "select order_reference from public.orders where idempotency_key=$1 and buyer_user_id=$2 and payment_method='cod'",
    [keyHash, buyerId],
  );
  return rows[0]?.order_reference;
}

function orderResponse(reference: string, status: 200 | 201) {
  return NextResponse.json({ reference, statusPath: "/orders/" + reference }, {
    status, headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  const tr = await getCopy();
  const user = await getCheckoutUser();
  if (!user) return NextResponse.json({ error: tr("سجّل دخولك بالبريد لاستكمال الطلب.") }, { status: 401 });
  try {
    const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? request.url).origin;
    if (request.headers.get("origin") !== origin) return new Response(null, { status: 403 });
    const raw = await request.text();
    if (raw.length > 64000) return NextResponse.json({ error: tr("بيانات الطلب كبيرة جدًا.") }, { status: 413 });
    const body = JSON.parse(raw);
    const items = parseCheckoutItems(body?.items);
    const requestedMethod = body?.payment_method === "card" ? "card" : body?.payment_method === "cod" || body?.payment_method === undefined ? "cod" : "invalid";
    if (requestedMethod === "invalid") return NextResponse.json({error: tr("اختار طريقة دفع متاحة.")}, {status: 400});
    const key = typeof body?.requestKey === "string" ? body.requestKey.toLowerCase() : "";
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
    const email = user.email;
    const address = body?.address;
    const note = typeof body?.note === "string" ? body.note.trim() : "";
    if (!requestKey.test(key) || name.length < 1 || name.length > 140
        || !phonePattern.test(phone) || (email && (!emailPattern.test(email) || email.length > 254))
        || !address || typeof address !== "object" || Array.isArray(address)
        || !["governorate", "city", "street"].every((field) => typeof address[field] === "string")
        || address.governorate.trim().length < 2 || address.governorate.trim().length > 100
        || address.city.trim().length < 2 || address.city.trim().length > 100
        || address.street.trim().length < 3 || address.street.trim().length > 250
        || note.length > 1000) {
      return NextResponse.json({ error: tr("راجع بيانات التواصل والعنوان.") }, { status: 400 });
    }
    const keyHash = createHash("sha256").update(key).digest("hex");
    if (requestedMethod === "cod" && body.payment_method !== undefined && process.env.CLIQO_DATABASE_URL) {
      const existing = await findOwnedOrder(keyHash, user.id);
      if (existing) return orderResponse(existing, 200);
    }
    const quote = await getCheckoutQuote(items).catch(async error => {
      // A simultaneous retry can see the first request's reservation before finding its order.
      if (requestedMethod === "cod" && body.payment_method !== undefined && process.env.CLIQO_DATABASE_URL) {
        const existing = await findOwnedOrder(keyHash, user.id);
        if (existing) return { existing } as const;
      }
      throw error;
    });
    if ("existing" in quote) return orderResponse(quote.existing, 200);
    if (quote.testMode) {
      if (body.payment_method !== undefined) {
        return NextResponse.json({error: tr("طلب الاختبار لا يحتاج طريقة دفع.")},{status:400});
      }
      const result = await createTestOrder({
        keyHash: createHash("sha256").update(key).digest("hex"), name, phone, address,
        note: note || null, locale: (await getLocale()) === "en" ? "en" : "ar", items,
        subtotal: quote.subtotalMinor, lines: quote.lines,
      });
      const response = NextResponse.json({reference: result.reference, statusPath: "/orders/" + result.reference},
        {status: result.existing ? 200 : 201, headers: {"Cache-Control":"no-store"}});
      response.cookies.set("cliqo_order_" + result.reference,key,{
        httpOnly:true,sameSite:"lax",secure:request.nextUrl.protocol==="https:",
        path:"/orders/"+result.reference,maxAge:60*60*24*30,
      });
      return response;
    }
    if (requestedMethod !== "cod" || !quote.paymentMethods.cod) {
      return NextResponse.json({error: tr("طريقة الدفع دي مش متاحة حاليًا.")}, {status: 409});
    }
    const client = await getDb().connect();
    let orderRows: { created_order_id: string; created_order_reference: string }[];
    try {
      await client.query("begin");
      const locale = await getLocale();
      await client.query("select set_config('cliqo.email_locale',$1,true)", [locale === "en" ? "en" : "ar"]);
      const result = await client.query<{ created_order_id: string; created_order_reference: string }>(
        "select * from app_private.create_cod_order($1,$2,$3,$4,$5::jsonb,$6,$7::jsonb)",
        [keyHash, name, phone, email || null, JSON.stringify(address), note || null, JSON.stringify(items)]
      );
      orderRows = result.rows;
      const id = orderRows[0]?.created_order_id;
      const owned = await client.query(
        `update public.orders set buyer_user_id=$2
         where id=$1 and (buyer_user_id=$2 or (buyer_user_id is null and lower(email_snapshot)=lower($3)))
         returning id`, [id, user.id, email],
      );
      if (!owned.rowCount) throw new CheckoutError(tr("تعذر ربط الطلب بالحساب."), 409);
      await client.query("select app_private.confirm_customer_cod_order($1,$2)", [id, user.id]);
      await client.query("commit");
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
    const reference = orderRows[0]?.created_order_reference;
    if (!reference || !/^CQ-[0-9]{6,}$/.test(reference)) throw new Error("Order creation returned no reference.");
    return orderResponse(reference, 201);
  } catch (error) {
    if (error instanceof CheckoutError) return NextResponse.json({ error: tr(error.message) }, { status: error.status });
    if (error instanceof SyntaxError) return NextResponse.json({ error: tr("بيانات الطلب غير صالحة.") }, { status: 400 });
    const detail = error instanceof Error ? error.message : "";
    if (detail === "checkout is closed") return NextResponse.json({ error: tr("استقبال الطلبات غير متاح حاليًا.") }, { status: 503 });
    if (detail === "SKU is not approved for sale" || detail === "insufficient stock") {
      return NextResponse.json({ error: tr("منتج في السلة لم يعد متاحًا. راجع السلة.") }, { status: 409 });
    }
    return NextResponse.json({ error: tr("تعذر تسجيل الطلب. جرّب مرة ثانية.") }, { status: 500 });
  }
}
