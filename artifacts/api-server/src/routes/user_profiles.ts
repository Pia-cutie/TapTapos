import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { userProfilesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, getClerkUserId } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/profile", requireAuth, async (req, res): Promise<void> => {
  const clerkId = getClerkUserId(req);
  const [profile] = await db
    .select()
    .from(userProfilesTable)
    .where(eq(userProfilesTable.clerkId, clerkId));
  if (!profile) {
    res.status(404).json({ error: "Profile not found" });
    return;
  }
  res.json(profile);
});

router.put("/profile", requireAuth, async (req, res): Promise<void> => {
  const clerkId = getClerkUserId(req);
  const { name, email, phone, profilePhoto } = req.body;
  if (!name || !email) {
    res.status(400).json({ error: "name and email are required" });
    return;
  }
  const [existing] = await db
    .select()
    .from(userProfilesTable)
    .where(eq(userProfilesTable.clerkId, clerkId));
  if (existing) {
    const [updated] = await db
      .update(userProfilesTable)
      .set({ name, email, phone, profilePhoto })
      .where(eq(userProfilesTable.clerkId, clerkId))
      .returning();
    res.json(updated);
  } else {
    const [created] = await db
      .insert(userProfilesTable)
      .values({ clerkId, name, email, phone, profilePhoto })
      .returning();
    res.status(201).json(created);
  }
});

export default router;
