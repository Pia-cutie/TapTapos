import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { productVariantsTable, productsTable, businessesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, getClerkUserId } from "../middlewares/auth";

const router: IRouter = Router();

async function verifyProductOwner(productId: number, ownerId: string): Promise<boolean> {
  const [product] = await db
    .select({ businessId: productsTable.businessId })
    .from(productsTable)
    .where(eq(productsTable.id, productId));
  if (!product) return false;
  const [business] = await db
    .select()
    .from(businessesTable)
    .where(eq(businessesTable.id, product.businessId));
  return !!business && business.ownerId === ownerId;
}

router.get(
  "/businesses/:businessId/products/:productId/variants",
  requireAuth,
  async (req, res): Promise<void> => {
    const productId = parseInt(String(req.params.productId), 10);
    const variants = await db
      .select()
      .from(productVariantsTable)
      .where(eq(productVariantsTable.productId, productId));
    res.json(variants);
  }
);

router.post(
  "/businesses/:businessId/products/:productId/variants",
  requireAuth,
  async (req, res): Promise<void> => {
    const productId = parseInt(String(req.params.productId), 10);
    const ownerId = getClerkUserId(req);
    if (!(await verifyProductOwner(productId, ownerId))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const { name, options, priceModifier } = req.body;
    if (!name) {
      res.status(400).json({ error: "name is required" });
      return;
    }
    const [variant] = await db
      .insert(productVariantsTable)
      .values({
        productId,
        name,
        options: options ?? [],
        priceModifier: priceModifier != null ? String(priceModifier) : "0",
      })
      .returning();
    res.status(201).json(variant);
  }
);

router.patch(
  "/businesses/:businessId/products/:productId/variants/:variantId",
  requireAuth,
  async (req, res): Promise<void> => {
    const productId = parseInt(String(req.params.productId), 10);
    const variantId = parseInt(String(req.params.variantId), 10);
    const ownerId = getClerkUserId(req);
    if (!(await verifyProductOwner(productId, ownerId))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const { name, options, priceModifier } = req.body;
    const updateData: Record<string, unknown> = {};
    if (name != null) updateData.name = name;
    if (options != null) updateData.options = options;
    if (priceModifier != null) updateData.priceModifier = String(priceModifier);
    const [updated] = await db
      .update(productVariantsTable)
      .set(updateData)
      .where(
        and(
          eq(productVariantsTable.id, variantId),
          eq(productVariantsTable.productId, productId)
        )
      )
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Variant not found" });
      return;
    }
    res.json(updated);
  }
);

router.delete(
  "/businesses/:businessId/products/:productId/variants/:variantId",
  requireAuth,
  async (req, res): Promise<void> => {
    const productId = parseInt(String(req.params.productId), 10);
    const variantId = parseInt(String(req.params.variantId), 10);
    const ownerId = getClerkUserId(req);
    if (!(await verifyProductOwner(productId, ownerId))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const [deleted] = await db
      .delete(productVariantsTable)
      .where(
        and(
          eq(productVariantsTable.id, variantId),
          eq(productVariantsTable.productId, productId)
        )
      )
      .returning();
    if (!deleted) {
      res.status(404).json({ error: "Variant not found" });
      return;
    }
    res.sendStatus(204);
  }
);

export default router;
