"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createHash } from "node:crypto";
import { requireStaff } from "@/lib/admin";
import { ADMIN_TRUSTED_DEVICE_COOKIE, trustCurrentAdminDevice } from "@/lib/admin-trusted-devices";
import { getDb } from "@/lib/db";

export async function trustAdminDevice(deviceName: string) {
  await trustCurrentAdminDevice(deviceName);
  revalidatePath("/cliqo-control/security");
  return { ok: true };
}

export async function revokeTrustedAdminDevice(formData: FormData) {
  const { staff } = await requireStaff();
  const deviceId = String(formData.get("deviceId") ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(deviceId)) return;

  const result = await getDb().query<{ token_hash: string }>(
    `delete from app_private.admin_trusted_devices
     where id = $1::uuid and user_id = $2
     returning token_hash`,
    [deviceId, staff.user_id],
  );
  const token = (await cookies()).get(ADMIN_TRUSTED_DEVICE_COOKIE)?.value;
  if (token && result.rows[0]?.token_hash) {
    const currentHash = createHash("sha256").update(token).digest("hex");
    if (currentHash === result.rows[0].token_hash) (await cookies()).delete(ADMIN_TRUSTED_DEVICE_COOKIE);
  }
  revalidatePath("/cliqo-control/security");
}
