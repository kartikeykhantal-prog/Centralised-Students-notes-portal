
import bcrypt from "bcryptjs";

import {
  createAccessToken,
  createRefreshToken,
  hashToken,
  verifyRefreshToken
} from "../config/authentication.js";

import {
  AuthorizedStudent,
  Branch,
  RefreshToken,
  User
} from "../models.js";

import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const REFRESH_COOKIE_NAME =
  process.env.REFRESH_COOKIE_NAME || "refreshToken";

const REFRESH_COOKIE_MAX_AGE = Number(
  process.env.REFRESH_COOKIE_MAX_AGE || 604800000
);

const normalizeUsername = (username) => {
  if (typeof username !== "string") return "";
  return username.trim().toLowerCase();
};

const checkCredentials = (username, password) => {
  if (
    !username ||
    typeof password !== "string" ||
    password.length === 0
  ) {
    throw new ApiError(400, "Username and password are required");
  }
};

const setRefreshCookie = (res, token) => {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: REFRESH_COOKIE_MAX_AGE,
    path: "/"
  });
};

const clearRefreshCookie = (res) => {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "strict",
    path: "/"
  });
};

const saveRefreshToken = async (user, refreshToken) => {
  const expirationDate = new Date(
    Date.now() + REFRESH_COOKIE_MAX_AGE
  );

  await RefreshToken.create({
    tokenHash: hashToken(refreshToken),
    userId: user.id,
    username: user.username,
    role: user.role,
    expiresAt: expirationDate
  });
};

const issueTokens = async (res, user) => {
  const accessToken = createAccessToken(user);
  const refreshToken = createRefreshToken(user);

  await saveRefreshToken(user, refreshToken);
  setRefreshCookie(res, refreshToken);

  return {
    accessToken,
    user: {
      id: user.id,
      username: user.username,
      name: user.name || user.username,
      role: user.role
    }
  };
};

const registerStudent = asyncHandler(async (req, res) => {
  const usn =
    typeof req.body.usn === "string"
      ? req.body.usn.trim().toUpperCase()
      : "";

  const password = req.body.password;

  if (!usn || typeof password !== "string" || !password) {
    throw new ApiError(400, "USN and password are required");
  }

  if (password.length < 8) {
    throw new ApiError(
      400,
      "Student passwords must be at least 8 characters"
    );
  }

  if (!/^[A-Z0-9]{3,30}$/.test(usn)) {
    throw new ApiError(400, "Please enter a valid USN");
  }

  const authorizedStudent = await AuthorizedStudent.findOne({
    usn,
    isAuthorized: true
  });

  if (!authorizedStudent) {
    throw new ApiError(
      403,
      "Your USN is not authorized for registration. Contact the administrator."
    );
  }

  // Verify that the student's branch exists and is active.
  const branchExists = await Branch.findOne({
    code: authorizedStudent.branch,
    isActive: true
  });

  if (!branchExists) {
    throw new ApiError(
      403,
      "Your branch is inactive or unavailable. Contact the administrator."
    );
  }

  const username = usn.toLowerCase();

  const existingUser = await User.findOne({ username });

  if (existingUser) {
    throw new ApiError(409, "This USN is already registered");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const newUser = await User.create({
    username,
    name: authorizedStudent.name,
    passwordHash,
    role: "student",
    branch: authorizedStudent.branch,
    admissionYear: authorizedStudent.admissionYear,
    currentSemester: authorizedStudent.currentSemester
  });

  const userDetails = {
    id: newUser.id,
    username: newUser.username,
    name: newUser.name,
    role: newUser.role
  };

  const tokens = await issueTokens(res, userDetails);

  res.status(201).json(
    new ApiResponse(201, tokens, "Student account created successfully")
  );
});

const loginUser = asyncHandler(async (req, res) => {
  const username = normalizeUsername(req.body.username);
  const password = req.body.password;

  checkCredentials(username, password);

  // Admin credentials remain environment-based.
  const adminUsername = normalizeUsername(process.env.ADMIN_USERNAME);

  const isAdmin =
    username === adminUsername &&
    password === process.env.ADMIN_PASSWORD;

  let user;

  if (isAdmin) {
    user = {
      id: "admin",
      username,
      name: process.env.ADMIN_NAME?.trim() || username,
      role: "admin"
    };
  } else {
    const account = await User.findOne({ username });

    let passwordMatches = false;

    if (account) {
      passwordMatches = await bcrypt.compare(
        password,
        account.passwordHash
      );
    }

    if (!passwordMatches) {
      throw new ApiError(401, "Invalid username or password");
    }

    // Recheck student authorization and branch status at login.
    if (account.role === "student") {
      const authorizedStudent = await AuthorizedStudent.findOne({
        usn: username.toUpperCase(),
        isAuthorized: true
      });

      if (!authorizedStudent) {
        throw new ApiError(
          403,
          "Your student account is not currently authorized. Contact the administrator."
        );
      }

      const branchExists = await Branch.findOne({
        code: authorizedStudent.branch,
        isActive: true
      });

      if (!branchExists) {
        throw new ApiError(
          403,
          "Your branch is inactive or unavailable. Contact the administrator."
        );
      }
    }

    let accountName = account.name;

    if (account.role === "student" && !accountName) {
      const authorizedStudent = await AuthorizedStudent.findOne({
        usn: account.username.toUpperCase(),
        isAuthorized: true
      }).select("name").lean();
      accountName = authorizedStudent?.name;
    }

    user = {
      id: account.id,
      username: account.username,
      name: accountName || account.username,
      role: account.role
    };
  }

  const tokens = await issueTokens(res, user);

  res.status(200).json(
    new ApiResponse(200, tokens, "Login successful")
  );
});

const refreshUserSession = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies[REFRESH_COOKIE_NAME];

  if (!refreshToken) {
    throw new ApiError(401, "Refresh token is missing");
  }

  let tokenPayload;

  try {
    tokenPayload = verifyRefreshToken(refreshToken);
  } catch {
    throw new ApiError(401, "Refresh token is invalid or expired");
  }

  const tokenHash = hashToken(refreshToken);

  const savedToken = await RefreshToken.findOne({ tokenHash });

  const tokenIsInvalid =
    !savedToken ||
    savedToken.revokedAt ||
    savedToken.expiresAt < new Date();

  if (tokenIsInvalid) {
    throw new ApiError(401, "Refresh token is invalid or expired");
  }

  // Replace the old refresh token so it cannot be reused.
  savedToken.revokedAt = new Date();
  await savedToken.save();

  let name = savedToken.username;

  if (savedToken.role === "admin" && tokenPayload.sub === "admin") {
    name = process.env.ADMIN_NAME?.trim() || savedToken.username;
  } else {
    const account = await User.findById(tokenPayload.sub).select("name username").lean();

    if (!account) {
      throw new ApiError(401, "User account is unavailable");
    }

    name = account.name || account.username || savedToken.username;

    if (savedToken.role === "student" && !account.name) {
      const authorizedStudent = await AuthorizedStudent.findOne({
        usn: savedToken.username.toUpperCase(),
        isAuthorized: true
      }).select("name").lean();
      name = authorizedStudent?.name || name;
    }
  }

  const user = {
    id: tokenPayload.sub,
    username: savedToken.username,
    name,
    role: savedToken.role
  };

  const tokens = await issueTokens(res, user);

  res.status(200).json(
    new ApiResponse(200, tokens, "Token refreshed")
  );
});

const checkAdminStatus = asyncHandler(async (req, res) => {
  const isAdmin = req.auth.role === "admin";

  res.json({
    isAdmin,
    user: req.auth
  });
});

const logoutUser = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies[REFRESH_COOKIE_NAME];

  if (refreshToken) {
    const tokenHash = hashToken(refreshToken);

    await RefreshToken.updateOne(
      { tokenHash },
      { $set: { revokedAt: new Date() } }
    );
  }

  clearRefreshCookie(res);

  res.status(200).json(
    new ApiResponse(200, null, "Logout successful")
  );
});

export {
  registerStudent,
  loginUser,
  refreshUserSession,
  checkAdminStatus,
  logoutUser
};
