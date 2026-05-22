import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { businessesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateBusinessBody,
  UpdateBusinessBody,
  UpdateBusinessParams,
  GetBusinessParams,
  DeleteBusinessParams,
  ListBusinessesResponse,
  GetBusinessResponse,
  UpdateBusinessResponse,
} from "@workspace/api-zod";
import { requireAuth, getClerkUserId } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/businesses", requireAuth, async (req, res): Promise<void> => {
  const ownerId = getClerkUserId(req);
  const businesses = await db
    .select()
    .from(businessesTable)
    .where(eq(businessesTable.ownerId, ownerId));
  res.json(ListBusinessesResponse.parse(businesses));
});

router.post("/businesses", requireAuth, async (req, res): Promise<void> => {
  const ownerId = getClerkUserId(req);
  const parsed = CreateBusinessBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [business] = await db
    .insert(businessesTable)
    .values({ ...parsed.data, ownerId })
    .returning();
  res.status(201).json(GetBusinessResponse.parse(business));
});

router.get("/businesses/:businessId", requireAuth, async (req, res): Promise<void> => {
  const params = GetBusinessParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ownerId = getClerkUserId(req);
  const [business] = await db
    .select()
    .from(businessesTable)
    .where(eq(businessesTable.id, params.data.businessId));
  if (!business) {
    res.status(404).json({ error: "Business not found" });
    return;
  }
  if (business.ownerId !== ownerId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  res.json(GetBusinessResponse.parse(business));
});

router.patch("/businesses/:businessId", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateBusinessParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateBusinessBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ownerId = getClerkUserId(req);
  const [existing] = await db
    .select()
    .from(businessesTable)
    .where(eq(businessesTable.id, params.data.businessId));
  if (!existing) {
    res.status(404).json({ error: "Business not found" });
    return;
  }
  if (existing.ownerId !== ownerId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const [updated] = await db
    .update(businessesTable)
    .set(parsed.data)
    .where(eq(businessesTable.id, params.data.businessId))
    .returning();
  res.json(UpdateBusinessResponse.parse(updated));
});

router.delete("/businesses/:businessId", requireAuth, async (req, res): Promise<void> => {
  const params = DeleteBusinessParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ownerId = getClerkUserId(req);
  const [existing] = await db
    .select()
    .from(businessesTable)
    .where(eq(businessesTable.id, params.data.businessId));
  if (!existing) {
    res.status(404).json({ error: "Business not found" });
    return;
  }
  if (existing.ownerId !== ownerId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  await db.delete(businessesTable).where(eq(businessesTable.id, params.data.businessId));
  res.sendStatus(204);
});

export default router;
