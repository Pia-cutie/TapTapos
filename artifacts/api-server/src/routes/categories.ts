import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { categoriesTable, businessesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import {
  ListCategoriesParams,
  CreateCategoryParams,
  CreateCategoryBody,
  UpdateCategoryParams,
  UpdateCategoryBody,
  DeleteCategoryParams,
  ListCategoriesResponse,
  UpdateCategoryResponse,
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

router.get("/businesses/:businessId/categories", requireAuth, async (req, res): Promise<void> => {
  const params = ListCategoriesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const categories = await db
    .select()
    .from(categoriesTable)
    .where(eq(categoriesTable.businessId, params.data.businessId))
    .orderBy(categoriesTable.sortOrder);
  res.json(ListCategoriesResponse.parse(categories));
});

router.post("/businesses/:businessId/categories", requireAuth, async (req, res): Promise<void> => {
  const params = CreateCategoryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ownerId = getClerkUserId(req);
  if (!(await verifyBusinessOwner(params.data.businessId, ownerId))) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const parsed = CreateCategoryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [category] = await db
    .insert(categoriesTable)
    .values({ ...parsed.data, businessId: params.data.businessId })
    .returning();
  res.status(201).json(category);
});

router.patch(
  "/businesses/:businessId/categories/:categoryId",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = UpdateCategoryParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const ownerId = getClerkUserId(req);
    if (!(await verifyBusinessOwner(params.data.businessId, ownerId))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const parsed = UpdateCategoryBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [updated] = await db
      .update(categoriesTable)
      .set(parsed.data)
      .where(
        and(
          eq(categoriesTable.id, params.data.categoryId),
          eq(categoriesTable.businessId, params.data.businessId)
        )
      )
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Category not found" });
      return;
    }
    res.json(UpdateCategoryResponse.parse(updated));
  }
);

router.delete(
  "/businesses/:businessId/categories/:categoryId",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = DeleteCategoryParams.safeParse(req.params);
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
      .delete(categoriesTable)
      .where(
        and(
          eq(categoriesTable.id, params.data.categoryId),
          eq(categoriesTable.businessId, params.data.businessId)
        )
      )
      .returning();
    if (!deleted) {
      res.status(404).json({ error: "Category not found" });
      return;
    }
    res.sendStatus(204);
  }
);

export default router;
