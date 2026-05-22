import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { feedbackTable, ordersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, getClerkUserId } from "../middlewares/auth";

const router: IRouter = Router();

router.get(
  "/businesses/:businessId/feedback",
  requireAuth,
  async (req, res): Promise<void> => {
    const businessId = parseInt(String(req.params.businessId), 10);
    const orders = await db
      .select({ id: ordersTable.id })
      .from(ordersTable)
      .where(eq(ordersTable.businessId, businessId));
    const orderIds = orders.map((o) => o.id);
    if (orderIds.length === 0) {
      res.json([]);
      return;
    }
    const allFeedback = await db.select().from(feedbackTable);
    const filtered = allFeedback.filter((f) => orderIds.includes(f.orderId));
    res.json(filtered);
  }
);

router.post(
  "/businesses/:businessId/orders/:orderId/feedback",
  requireAuth,
  async (req, res): Promise<void> => {
    const orderId = parseInt(String(req.params.orderId), 10);
    const clerkId = getClerkUserId(req);
    const { rating, comment } = req.body;
    if (rating == null || rating < 1 || rating > 5) {
      res.status(400).json({ error: "rating must be between 1 and 5" });
      return;
    }
    const [existing] = await db
      .select()
      .from(feedbackTable)
      .where(and(eq(feedbackTable.orderId, orderId), eq(feedbackTable.clerkId, clerkId)));
    if (existing) {
      res.status(409).json({ error: "Feedback already submitted for this order" });
      return;
    }
    const [feedback] = await db
      .insert(feedbackTable)
      .values({ orderId, clerkId, rating, comment })
      .returning();
    res.status(201).json(feedback);
  }
);

export default router;
