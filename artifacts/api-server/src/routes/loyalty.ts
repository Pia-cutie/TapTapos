import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { loyaltyPointsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, getClerkUserId } from "../middlewares/auth";

const router: IRouter = Router();

router.get(
  "/businesses/:businessId/loyalty",
  requireAuth,
  async (req, res): Promise<void> => {
    const businessId = parseInt(String(req.params.businessId), 10);
    const clerkId = getClerkUserId(req);
    const [record] = await db
      .select()
      .from(loyaltyPointsTable)
      .where(
        and(
          eq(loyaltyPointsTable.clerkId, clerkId),
          eq(loyaltyPointsTable.businessId, businessId)
        )
      );
    res.json(record ?? { clerkId, businessId, points: 0, totalEarned: 0, totalRedeemed: 0 });
  }
);

router.get(
  "/businesses/:businessId/loyalty/all",
  requireAuth,
  async (req, res): Promise<void> => {
    const businessId = parseInt(String(req.params.businessId), 10);
    const records = await db
      .select()
      .from(loyaltyPointsTable)
      .where(eq(loyaltyPointsTable.businessId, businessId));
    res.json(records);
  }
);

router.post(
  "/businesses/:businessId/loyalty/award",
  requireAuth,
  async (req, res): Promise<void> => {
    const businessId = parseInt(String(req.params.businessId), 10);
    const { targetClerkId, points } = req.body;
    if (!targetClerkId || points == null) {
      res.status(400).json({ error: "targetClerkId and points are required" });
      return;
    }
    const awarded = parseInt(String(points), 10);
    const [existing] = await db
      .select()
      .from(loyaltyPointsTable)
      .where(
        and(
          eq(loyaltyPointsTable.clerkId, targetClerkId),
          eq(loyaltyPointsTable.businessId, businessId)
        )
      );
    if (existing) {
      const [updated] = await db
        .update(loyaltyPointsTable)
        .set({
          points: existing.points + awarded,
          totalEarned: existing.totalEarned + awarded,
        })
        .where(eq(loyaltyPointsTable.id, existing.id))
        .returning();
      res.json(updated);
    } else {
      const [created] = await db
        .insert(loyaltyPointsTable)
        .values({
          clerkId: targetClerkId,
          businessId,
          points: awarded,
          totalEarned: awarded,
          totalRedeemed: 0,
        })
        .returning();
      res.status(201).json(created);
    }
  }
);

router.post(
  "/businesses/:businessId/loyalty/redeem",
  requireAuth,
  async (req, res): Promise<void> => {
    const businessId = parseInt(String(req.params.businessId), 10);
    const clerkId = getClerkUserId(req);
    const { points } = req.body;
    if (points == null) {
      res.status(400).json({ error: "points is required" });
      return;
    }
    const redeemed = parseInt(String(points), 10);
    const [existing] = await db
      .select()
      .from(loyaltyPointsTable)
      .where(
        and(
          eq(loyaltyPointsTable.clerkId, clerkId),
          eq(loyaltyPointsTable.businessId, businessId)
        )
      );
    if (!existing || existing.points < redeemed) {
      res.status(400).json({ error: "Insufficient loyalty points" });
      return;
    }
    const [updated] = await db
      .update(loyaltyPointsTable)
      .set({
        points: existing.points - redeemed,
        totalRedeemed: existing.totalRedeemed + redeemed,
      })
      .where(eq(loyaltyPointsTable.id, existing.id))
      .returning();
    res.json(updated);
  }
);

export default router;
