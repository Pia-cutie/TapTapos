import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { productsTable, businessesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import {
  ListProductsParams,
  CreateProductParams,
  CreateProductBody,
  GetProductParams,
  UpdateProductParams,
  UpdateProductBody,
  DeleteProductParams,
  ListProductsResponse,
  GetProductResponse,
  UpdateProductResponse,
} from "@workspace/api-zod";
import { requireAuth, getClerkUserId } from "../middlewares/auth";

const router: IRouter = Router();

async function verifyBusinessOwner(businessId: number, ownerId: string): Promise<boolean> {
  const [business] = await db
    .select()
    .from(businessesTable)
    .where(eq(businessesTable.id, businessId));
  return !!business && business.ownerId === ownerId;
}

router.get("/businesses/:businessId/products", requireAuth, async (req, res): Promise<void> => {
  const params = ListProductsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const products = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.businessId, params.data.businessId))
    .orderBy(productsTable.sortOrder);
  res.json(ListProductsResponse.parse(products));
});

router.post("/businesses/:businessId/products", requireAuth, async (req, res): Promise<void> => {
  const params = CreateProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ownerId = getClerkUserId(req);
  if (!(await verifyBusinessOwner(params.data.businessId, ownerId))) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [product] = await db
    .insert(productsTable)
    .values({ ...parsed.data, businessId: params.data.businessId, price: String(parsed.data.price) })
    .returning();
  res.status(201).json(GetProductResponse.parse(product));
});

router.get(
  "/businesses/:businessId/products/:productId",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = GetProductParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [product] = await db
      .select()
      .from(productsTable)
      .where(
        and(
          eq(productsTable.id, params.data.productId),
          eq(productsTable.businessId, params.data.businessId)
        )
      );
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    res.json(GetProductResponse.parse(product));
  }
);

router.patch(
  "/businesses/:businessId/products/:productId",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = UpdateProductParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const ownerId = getClerkUserId(req);
    if (!(await verifyBusinessOwner(params.data.businessId, ownerId))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const parsed = UpdateProductBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const updateData: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.price != null) {
      updateData.price = String(parsed.data.price);
    }
    const [updated] = await db
      .update(productsTable)
      .set(updateData)
      .where(
        and(
          eq(productsTable.id, params.data.productId),
          eq(productsTable.businessId, params.data.businessId)
        )
      )
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    res.json(UpdateProductResponse.parse(updated));
  }
);

router.delete(
  "/businesses/:businessId/products/:productId",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = DeleteProductParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const ownerId = getClerkUserId(req);
    if (!(await verifyBusinessOwner(params.data.businessId, ownerId))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const [deleted] = await db
      .delete(productsTable)
      .where(
        and(
          eq(productsTable.id, params.data.productId),
          eq(productsTable.businessId, params.data.businessId)
        )
      )
      .returning();
    if (!deleted) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    res.sendStatus(204);
  }
);

export default router;
