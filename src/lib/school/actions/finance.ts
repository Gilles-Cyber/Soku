"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSchoolMember } from "@/lib/school/access";
import { handleAction, type ActionResult } from "@/lib/school/action-result";
import { PERM } from "@/lib/school/permissions";
import { formObject, idArg } from "@/lib/school/form";
import { discountSchema, feeItemSchema, paymentSchema, voidPaymentSchema } from "@/lib/validators/school";
import {
  addDiscount,
  addFeeItem,
  deleteFeeItem,
  recordPayment,
  removeDiscount,
  voidPayment,
} from "@/lib/school/services/finance";

export async function recordPaymentAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  let paymentId: string | null = null;
  const result = await handleAction<undefined>(async () => {
    const member = await requireSchoolMember(PERM.FINANCE);
    const payment = await recordPayment(member, paymentSchema.parse(formObject(formData)));
    paymentId = payment.id;
    revalidatePath("/finances", "layout");
    return { ok: true };
  });
  if (result.ok && paymentId) redirect(`/imprimer/recu/${paymentId}?nouveau=1`);
  return result;
}

export async function voidPaymentAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.FINANCE);
    const input = voidPaymentSchema.parse(formObject(formData));
    await voidPayment(member, input.paymentId, input.reason);
    revalidatePath("/finances", "layout");
    return { ok: true, message: "Paiement annulé." };
  });
}

export async function addDiscountAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.FINANCE);
    await addDiscount(member, discountSchema.parse(formObject(formData)));
    revalidatePath("/finances", "layout");
    return { ok: true, message: "Remise enregistrée." };
  });
}

export async function removeDiscountAction(discountId: string): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.FINANCE);
    await removeDiscount(member, idArg(discountId));
    revalidatePath("/finances", "layout");
    return { ok: true, message: "Remise supprimée." };
  });
}

export async function addFeeItemAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.FINANCE);
    await addFeeItem(member, feeItemSchema.parse(formObject(formData)));
    revalidatePath("/finances/frais");
    return { ok: true, message: "Rubrique ajoutée." };
  });
}

export async function deleteFeeItemAction(feeItemId: string): Promise<ActionResult> {
  return handleAction(async () => {
    const member = await requireSchoolMember(PERM.FINANCE);
    await deleteFeeItem(member, idArg(feeItemId));
    revalidatePath("/finances/frais");
    return { ok: true, message: "Rubrique supprimée." };
  });
}
