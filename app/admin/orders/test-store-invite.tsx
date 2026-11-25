"use client";

import { useRef, useState } from "react";

export function TestStoreInvite({ ar }: { ar: boolean }) {
  const field = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  async function generate() {
    setLoading(true);
    setStatus("");
    setLink("");
    try {
      const response = await fetch("/cliqo-control/orders/test-store", {
        method: "POST",
        body: new URLSearchParams({ mode: "invite" }),
      });
      if (!response.ok || response.redirected) throw new Error("Invite unavailable");
      const { link: nextLink } = await response.json();
      setLink(nextLink);
    } catch {
      setStatus(ar ? "تعذّر إنشاء الرابط. راجع جلسة المالك وحالة المتجر." : "Could not create the link. Check your owner session and store status.");
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setStatus(ar ? "اتنسخ رابط الاختبار." : "Test link copied.");
    } catch {
      field.current?.select();
    }
  }

  return <div className="test-store-invite">
    <button className="save-note" type="button" onClick={generate} disabled={loading}>
      {loading ? (ar ? "بنجهّز الرابط…" : "Creating link…") : (ar ? "رابط اختبار للموبايل" : "Mobile test link")}
    </button>
    {link && <>
      <input ref={field} readOnly value={link} dir="ltr" aria-label={ar ? "رابط الاختبار" : "Test link"} />
      <button className="save-note" type="button" onClick={copy}>{ar ? "انسخ الرابط" : "Copy link"}</button>
      <small>{ar ? "صالح لمدة ١٠ دقايق ولاستخدام واحد." : "Single use. Expires in 10 minutes."}</small>
    </>}
    {status && <small role="status">{status}</small>}
  </div>;
}
