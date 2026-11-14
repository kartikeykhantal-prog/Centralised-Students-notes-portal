
import express from "express";
import { requireAdmin } from "../middleware/authorization.js";
import {
  getBranches,
  createBranch,
  updateBranch
} from "../controllers/branchController.js";

const router = express.Router();

router.get("/", requireAdmin, getBranches);
router.post("/", requireAdmin, createBranch);
router.patch("/:branchId", requireAdmin, updateBranch);

export default router;
