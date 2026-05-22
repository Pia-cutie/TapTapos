import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { businessesTable, staffTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { GetMeResponse } from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/auth/me", requireAuth, async (req, res): Promise<void> => {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const businesses = await db
    .select()
    .from(businessesTable)
    .where(eq(businessesTable.ownerId, userId));

  const staffRecords = await db
    .select()
    .from(staffTable)
    .where(eq(staffTable.clerkId, userId));

  const staffBusinessIds = staffRecords.map((s) => s.businessId);

  res.json(
    GetMeResponse.parse({
      clerkId: userId,
      businessIds: businesses.map((b) => b.id),
      staffBusinessIds,
    })
  );
});

export default router;
