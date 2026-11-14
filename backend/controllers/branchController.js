
import { Branch } from "../models.js";
import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const getBranches = asyncHandler(async (req, res) => {
  const branches = await Branch.find()
    .sort({ name: 1 })
    .lean();

  res.status(200).json(
    new ApiResponse(200, branches, "Branches fetched successfully")
  );
});

const createBranch = asyncHandler(async (req, res) => {
  const name =
    typeof req.body.name === "string" ? req.body.name.trim() : "";

  const code =
    typeof req.body.code === "string"
      ? req.body.code.trim().toUpperCase()
      : "";

  if (!name || name.length > 100) {
    throw new ApiError(400, "Branch name is required (maximum 100 characters)");
  }

  if (!/^[A-Z0-9_-]{2,15}$/.test(code)) {
    throw new ApiError(
      400,
      "Branch code must be 2–15 characters using letters, numbers, hyphens or underscores"
    );
  }

  const existing = await Branch.findOne({ code });

  if (existing) {
    throw new ApiError(409, "Branch code already exists");
  }

  const branch = await Branch.create({
    name,
    code,
    isActive: true
  });

  res.status(201).json(
    new ApiResponse(201, branch, "Branch created successfully")
  );
});

const updateBranch = asyncHandler(async (req, res) => {
  const updates = {};

  if (typeof req.body.name === "string") {
    const name = req.body.name.trim();

    if (!name || name.length > 100) {
      throw new ApiError(400, "Invalid branch name");
    }

    updates.name = name;
  }

  if (typeof req.body.isActive === "boolean") {
    updates.isActive = req.body.isActive;
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, "No valid branch updates provided");
  }

  const branch = await Branch.findByIdAndUpdate(
    req.params.branchId,
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!branch) {
    throw new ApiError(404, "Branch not found");
  }

  res.status(200).json(
    new ApiResponse(200, branch, "Branch updated successfully")
  );
});

export {
  getBranches,
  createBranch,
  updateBranch
};
