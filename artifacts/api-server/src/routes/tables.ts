import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { tablesTable, businessesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import {
  ListTablesParams,
  CreateTableParams,
  CreateTableBody,
  UpdateTableParams,
  UpdateTableBody,
  DeleteTableParams,
  ListTablesResponse,
  UpdateTableResponse,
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

router.get("/businesses/:businessId/tables", requireAuth, async (req, res): Promise<void> => {
  const params = ListTablesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const tables = await db
    .select()
    .from(tablesTable)
    .where(eq(tablesTable.businessId, params.data.businessId));
  res.json(ListTablesResponse.parse(tables));
});

router.post("/businesses/:businessId/tables", requireAuth, async (req, res): Promise<void> => {
  const params = CreateTableParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ownerId = getClerkUserId(req);
  if (!(await verifyBusinessOwner(params.data.businessId, ownerId))) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const parsed = CreateTableBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [table] = await db
    .insert(tablesTable)
    .values({ ...parsed.data, businessId: params.data.businessId })
    .returning();
  res.status(201).json(table);
});

router.patch(
  "/businesses/:businessId/tables/:tableId",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = UpdateTableParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const ownerId = getClerkUserId(req);
    if (!(await verifyBusinessOwner(params.data.businessId, ownerId))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const parsed = UpdateTableBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [updated] = await db
      .update(tablesTable)
      .set(parsed.data)
      .where(
        and(
          eq(tablesTable.id, params.data.tableId),
          eq(tablesTable.businessId, params.data.businessId)
        )
      )
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Table not found" });
      return;
    }
    res.json(UpdateTableResponse.parse(updated));
  }
);

router.delete(
  "/businesses/:businessId/tables/:tableId",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = DeleteTableParams.safeParse(req.params);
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
      .delete(tablesTable)
      .where(
        and(
          eq(tablesTable.id, params.data.tableId),
          eq(tablesTable.businessId, params.data.businessId)
        )
      )
      .returning();
    if (!deleted) {
      res.status(404).json({ error: "Table not found" });
      return;
    }
    res.sendStatus(204);
  }
);

export default router;
