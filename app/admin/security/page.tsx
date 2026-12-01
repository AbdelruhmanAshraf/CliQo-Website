import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/safe-next-path";
import { hasTrustedAdminDevice, listTrustedAdminDevices } from "@/lib/admin-trusted-devices";
import { getCopy } from "@/i18n/server";
import type { StaffRole } from "@/lib/admin";
import { AdminShell } from "../admin-shell";
import { revokeTrustedAdminDevice } from "./actions";
import { OwnerMfaGate } from "./security-gate";

export default async function OwnerSecurityPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const tr = await getCopy();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect("/login?next=%2Fcliqo-control%2Forders");
  const { data: staff } = await supabase.from("staff_members").select("user_id,display_name,role,is_active")
    .eq("user_id", auth.claims.sub).eq("is_active", true).maybeSingle();
  if (!staff) notFound();
  const { next } = await searchParams;
  const requestedNext = safeNextPath(next ?? "/cliqo-control/orders");
  const safeNext = requestedNext.startsWith("/cliqo-control") ? requestedNext : "/cliqo-control/orders";
  const hasRecentMfa = (auth.claims as Record<string, unknown>).aal === "aal2";
  const isTrustedDevice = await hasTrustedAdminDevice(staff.user_id);
  if (!hasRecentMfa && !isTrustedDevice) return <OwnerMfaGate next={safeNext} />;

  const devices = await listTrustedAdminDevices(staff.user_id);
  const pick = (ar: string, en: string) => tr.locale === "ar" ? ar : en;
  const dateLabel = (value: string) => new Date(value).toLocaleDateString(tr.locale === "ar" ? "ar-EG" : "en-US", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Cairo",
  });

  return <AdminShell staffName={staff.display_name} staffRole={staff.role as StaffRole}>
    <section className="ops-content">
      <div className="ops-heading"><div>
        <p className="ops-eyebrow">{pick("حماية الحساب", "Account security")}</p>
        <h1>{pick("الأجهزة الموثوقة", "Trusted devices")}</h1>
        <p>{pick("الأجهزة هنا تتجاوز طلب رمز تطبيق المصادقة لمدة 90 يومًا. تقدر تلغي الثقة عن أي جهاز في أي وقت.", "Devices here skip the authenticator code for 90 days. You can revoke any device at any time.")}</p>
      </div></div>
      {!hasRecentMfa && <p role="status">{pick("هذا الجهاز موثوق حاليًا.", "This device is currently trusted.")}</p>}
      {devices.length === 0 ? <p>{pick("مافيش أجهزة موثوقة حاليًا. فعّل خيار توثيق الجهاز بعد إدخال رمز MFA.", "No trusted devices yet. Choose to trust a device after entering an MFA code.")}</p> :
        <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 12, maxWidth: 760 }}>
          {devices.map((device) => <li key={device.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", background: "white", border: "1px solid var(--color-border)", borderRadius: 14, padding: 18 }}>
            <div>
              <strong>{device.device_name}{device.is_current ? ` · ${pick("هذا الجهاز", "This device")}` : ""}</strong>
              <p style={{ margin: "4px 0 0", color: "#555", fontSize: 13 }}>
                {pick("آخر استخدام", "Last used")}: {dateLabel(device.last_used_at)} · {pick("ينتهي", "Expires")}: {dateLabel(device.expires_at)}
              </p>
            </div>
            <form action={revokeTrustedAdminDevice}>
              <input type="hidden" name="deviceId" value={device.id} />
              <button type="submit" className="export-button">{pick("إلغاء الثقة", "Revoke trust")}</button>
            </form>
          </li>)}
        </ul>}
    </section>
  </AdminShell>;
}
