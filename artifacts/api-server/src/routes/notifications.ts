import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { notificationsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth, getClerkUserId } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/notifications", requireAuth, async (req, res): Promise<void> => {
  const clerkId = getClerkUserId(req);
  const notifications = await db
    .select()
    .from(notificationsTable)
    .where(eq(notificationsTable.clerkId, clerkId))
    .orderBy(desc(notificationsTable.createdAt))
    .limit(50);
  res.json(notifications);
});

router.patch(
  "/notifications/:notificationId/read",
  requireAuth,
  async (req, res): Promise<void> => {
    const notificationId = parseInt(String(req.params.notificationId), 10);
    const clerkId = getClerkUserId(req);
    const [updated] = await db
      .update(notificationsTable)
      .set({ isRead: true })
      .where(
        and(
          eq(notificationsTable.id, notificationId),
          eq(notificationsTable.clerkId, clerkId)
        )
      )
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Notification not found" });
      return;
    }
    res.json(updated);
  }
);

router.patch("/notifications/read-all", requireAuth, async (req, res): Promise<void> => {
  const clerkId = getClerkUserId(req);
  await db
    .update(notificationsTable)
    .set({ isRead: true })
    .where(eq(notificationsTable.clerkId, clerkId));
  res.json({ success: true });
});

router.delete(
  "/notifications/:notificationId",
  requireAuth,
  async (req, res): Promise<void> => {
    const notificationId = parseInt(String(req.params.notificationId), 10);
    const clerkId = getClerkUserId(req);
    await db
      .delete(notificationsTable)
      .where(
        and(
          eq(notificationsTable.id, notificationId),
          eq(notificationsTable.clerkId, clerkId)
        )
      );
    res.sendStatus(204);
  }
);

export default router;
