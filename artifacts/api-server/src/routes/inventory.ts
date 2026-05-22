import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { inventoryLogsTable, productsTable, businessesTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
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
  "/businesses/:businessId/inventory/logs",
  requireAuth,
  async (req, res): Promise<void> => {
    const businessId = parseInt(String(req.params.businessId), 10);
    const ownerId = getClerkUserId(req);
    if (!(await verifyBusinessOwner(businessId, ownerId))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const products = await db
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(eq(productsTable.businessId, businessId));
    const productIds = products.map((p) => p.id);
    if (productIds.length === 0) {
      res.json([]);
      return;
    }
    const logs = await db
      .select()
      .from(inventoryLogsTable)
      .orderBy(desc(inventoryLogsTable.createdAt))
      .limit(200);
    res.json(logs.filter((l) => productIds.includes(l.productId)));
  }
);

router.get(
  "/businesses/:businessId/products/:productId/inventory",
  requireAuth,
  async (req, res): Promise<void> => {
    const productId = parseInt(String(req.params.productId), 10);
    const logs = await db
      .select()
      .from(inventoryLogsTable)
      .where(eq(inventoryLogsTable.productId, productId))
      .orderBy(desc(inventoryLogsTable.createdAt));
    res.json(logs);
  }
);

router.post(
  "/businesses/:businessId/products/:productId/inventory",
  requireAuth,
  async (req, res): Promise<void> => {
    const businessId = parseInt(String(req.params.businessId), 10);
    const productId = parseInt(String(req.params.productId), 10);
    const ownerId = getClerkUserId(req);
    if (!(await verifyBusinessOwner(businessId, ownerId))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const { change, reason, notes } = req.body;
    if (change == null) {
      res.status(400).json({ error: "change is required" });
      return;
    }
    const [product] = await db
      .select()
      .from(productsTable)
      .where(and(eq(productsTable.id, productId), eq(productsTable.businessId, businessId)));
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    const stockBefore = product.stock ?? 0;
    const stockAfter = stockBefore + parseInt(String(change), 10);
    const [log] = await db
      .insert(inventoryLogsTable)
      .values({
        productId,
        change: parseInt(String(change), 10),
        stockBefore,
        stockAfter,
        reason: reason ?? "adjustment",
        notes,
        createdBy: ownerId,
      })
      .returning();
    await db
      .update(productsTable)
      .set({ stock: stockAfter })
      .where(eq(productsTable.id, productId));
    res.status(201).json(log);
  }
);

export default router;
