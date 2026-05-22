import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { promosTable, businessesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, getClerkUserId } from "../middlewares/auth";

const router: IRouter = Router();

async function verifyBusinessOwner(businessId: number, ownerId: string): Promise<boolean> {
  const [business] = await db
    .select()
    .from(businessesTable)
    .where(eq(businessesTable.id, businessId));
  return !!business && business.ownerId === ownerId;
}

router.get(
  "/businesses/:businessId/promos",
  requireAuth,
  async (req, res): Promise<void> => {
    const businessId = parseInt(String(req.params.businessId), 10);
    const promos = await db
      .select()
      .from(promosTable)
      .where(eq(promosTable.businessId, businessId));
    res.json(promos);
  }
);

router.post(
  "/businesses/:businessId/promos",
  requireAuth,
  async (req, res): Promise<void> => {
    const businessId = parseInt(String(req.params.businessId), 10);
    const ownerId = getClerkUserId(req);
    if (!(await verifyBusinessOwner(businessId, ownerId))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const { code, type, value, minOrderAmount, maxDiscountAmount, expiresAt, usageLimit } =
      req.body;
    if (!code || !type || value == null) {
      res.status(400).json({ error: "code, type, and value are required" });
      return;
    }
    const [promo] = await db
      .insert(promosTable)
      .values({
        businessId,
        code: String(code).toUpperCase(),
        type,
        value: String(value),
        minOrderAmount: minOrderAmount != null ? String(minOrderAmount) : null,
        maxDiscountAmount: maxDiscountAmount != null ? String(maxDiscountAmount) : null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        usageLimit: usageLimit ?? null,
      })
      .returning();
    res.status(201).json(promo);
  }
);

router.patch(
  "/businesses/:businessId/promos/:promoId",
  requireAuth,
  async (req, res): Promise<void> => {
    const businessId = parseInt(String(req.params.businessId), 10);
    const promoId = parseInt(String(req.params.promoId), 10);
    const ownerId = getClerkUserId(req);
    if (!(await verifyBusinessOwner(businessId, ownerId))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const { isActive, usageLimit, expiresAt } = req.body;
    const updateData: Record<string, unknown> = {};
    if (isActive != null) updateData.isActive = isActive;
    if (usageLimit != null) updateData.usageLimit = usageLimit;
    if (expiresAt != null) updateData.expiresAt = new Date(expiresAt);
    const [updated] = await db
      .update(promosTable)
      .set(updateData)
      .where(and(eq(promosTable.id, promoId), eq(promosTable.businessId, businessId)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Promo not found" });
      return;
    }
    res.json(updated);
  }
);

router.delete(
  "/businesses/:businessId/promos/:promoId",
  requireAuth,
  async (req, res): Promise<void> => {
    const businessId = parseInt(String(req.params.businessId), 10);
    const promoId = parseInt(String(req.params.promoId), 10);
    const ownerId = getClerkUserId(req);
    if (!(await verifyBusinessOwner(businessId, ownerId))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const [deleted] = await db
      .delete(promosTable)
      .where(and(eq(promosTable.id, promoId), eq(promosTable.businessId, businessId)))
      .returning();
    if (!deleted) {
      res.status(404).json({ error: "Promo not found" });
      return;
    }
    res.sendStatus(204);
  }
);

router.post(
  "/businesses/:businessId/promos/validate",
  requireAuth,
  async (req, res): Promise<void> => {
    const businessId = parseInt(String(req.params.businessId), 10);
    const { code, orderAmount } = req.body;
    if (!code) {
      res.status(400).json({ error: "code is required" });
      return;
    }
    const [promo] = await db
      .select()
      .from(promosTable)
      .where(
        and(
          eq(promosTable.businessId, businessId),
          eq(promosTable.code, String(code).toUpperCase()),
          eq(promosTable.isActive, true)
        )
      );
    if (!promo) {
      res.status(404).json({ error: "Invalid or expired promo code" });
      return;
    }
    if (promo.expiresAt && new Date(promo.expiresAt) < new Date()) {
      res.status(400).json({ error: "Promo code has expired" });
      return;
    }
    if (promo.usageLimit != null && promo.usageCount >= promo.usageLimit) {
      res.status(400).json({ error: "Promo code usage limit reached" });
      return;
    }
    const amount = Number(orderAmount ?? 0);
    if (promo.minOrderAmount && amount < Number(promo.minOrderAmount)) {
      res.status(400).json({ error: `Minimum order amount is ${promo.minOrderAmount}` });
      return;
    }
    let discountAmount =
      promo.type === "percentage"
        ? (amount * Number(promo.value)) / 100
        : Number(promo.value);
    if (promo.maxDiscountAmount) {
      discountAmount = Math.min(discountAmount, Number(promo.maxDiscountAmount));
    }
    res.json({ promo, discountAmount });
  }
);

export default router;
