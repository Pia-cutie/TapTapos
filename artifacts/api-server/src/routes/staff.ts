import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { staffTable, businessesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import {
  ListStaffParams,
  InviteStaffParams,
  InviteStaffBody,
  UpdateStaffParams,
  UpdateStaffBody,
  RemoveStaffParams,
  ListStaffResponse,
  UpdateStaffResponse,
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

router.get("/businesses/:businessId/staff", requireAuth, async (req, res): Promise<void> => {
  const params = ListStaffParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const staff = await db
    .select()
    .from(staffTable)
    .where(eq(staffTable.businessId, params.data.businessId));
  res.json(ListStaffResponse.parse(staff));
});

router.post("/businesses/:businessId/staff", requireAuth, async (req, res): Promise<void> => {
  const params = InviteStaffParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ownerId = getClerkUserId(req);
  if (!(await verifyBusinessOwner(params.data.businessId, ownerId))) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const parsed = InviteStaffBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [member] = await db
    .insert(staffTable)
    .values({
      businessId: params.data.businessId,
      email: parsed.data.email,
      name: parsed.data.name ?? parsed.data.email,
      role: parsed.data.role ?? "cashier",
      status: "invited",
    })
    .returning();
  res.status(201).json(member);
});

router.patch(
  "/businesses/:businessId/staff/:staffId",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = UpdateStaffParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const ownerId = getClerkUserId(req);
    if (!(await verifyBusinessOwner(params.data.businessId, ownerId))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const parsed = UpdateStaffBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [updated] = await db
      .update(staffTable)
      .set(parsed.data)
      .where(
        and(
          eq(staffTable.id, params.data.staffId),
          eq(staffTable.businessId, params.data.businessId)
        )
      )
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Staff member not found" });
      return;
    }
    res.json(UpdateStaffResponse.parse(updated));
  }
);

router.delete(
  "/businesses/:businessId/staff/:staffId",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = RemoveStaffParams.safeParse(req.params);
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
      .delete(staffTable)
      .where(
        and(
          eq(staffTable.id, params.data.staffId),
          eq(staffTable.businessId, params.data.businessId)
        )
      )
      .returning();
    if (!deleted) {
      res.status(404).json({ error: "Staff member not found" });
      return;
    }
    res.sendStatus(204);
  }
);

export default router;
