// src/services/userService.js

const teamCClient = require("../clients/teamCClient");

const VALID_ROLES = ["Employee", "IT Admin", "Auditor"];

async function listUsers() {
  return teamCClient.getUsers();
}

async function getUserById(userId) {
  const user = await teamCClient.getUser(userId);
  if (!user) {
    const err = new Error(`User with ID '${userId}' not found.`);
    err.status = 404;
    err.code = "NOT_FOUND";
    throw err;
  }
  return user;
}

async function createUser(userData, actorUser) {
  const { name, username, role, password, email } = userData || {};

  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof username !== "string" ||
    !username.trim() ||
    typeof role !== "string" ||
    typeof password !== "string" ||
    !password
  ) {
    const err = new Error(
      "name, username, role, and password are required."
    );
    err.status = 400;
    err.code = "VALIDATION_ERROR";
    throw err;
  }

  if (
    username.length < 3 ||
    username.length > 50 ||
    !/^[A-Za-z0-9_.-]+$/.test(username)
  ) {
    const err = new Error(
      "Username must be 3-50 characters and contain only letters, numbers, _, . or -."
    );
    err.status = 400;
    err.code = "VALIDATION_ERROR";
    throw err;
  }

  if (password.length < 8 || password.length > 200) {
    const err = new Error(
      "Password must be between 8 and 200 characters."
    );
    err.status = 400;
    err.code = "VALIDATION_ERROR";
    throw err;
  }

  if (!VALID_ROLES.includes(role)) {
    const err = new Error(
      `Invalid role. Allowed roles: ${VALID_ROLES.join(", ")}`
    );
    err.status = 400;
    err.code = "VALIDATION_ERROR";
    throw err;
  }

  if (email !== undefined && (
    typeof email !== "string" ||
    email.length > 150 ||
    !email.includes("@")
  )) {
    const err = new Error("Email must be valid and no longer than 150 characters.");
    err.status = 400;
    err.code = "VALIDATION_ERROR";
    throw err;
  }

  if (!actorUser || !actorUser.role || actorUser.user_id == null) {
    const err = new Error(
      "The logged-in administrator's identity is missing."
    );
    err.status = 401;
    err.code = "IDENTITY_REQUIRED";
    throw err;
  }

  const payload = {
    name: name.trim(),
    username: username.trim(),
    role,
    password,
  };

  if (email !== undefined && email.trim()) {
    payload.email = email.trim();
  }

  // Team C checks duplicate usernames/emails and is the
  // authoritative source for user records.
  const createdUser = await teamCClient.createUser(payload, {
    user: actorUser,
  });

  // Do not return a password or password hash to the frontend.
  if (!createdUser || createdUser.user_id == null) {
    const err = new Error(
      "Team C returned an invalid user-creation response."
    );
    err.status = 502;
    err.code = "UPSTREAM_INVALID_RESPONSE";
    throw err;
  }

  const {
    password: ignoredPassword,
    password_hash: ignoredPasswordHash,
    ...safeUser
  } = createdUser;

  return safeUser;
}


async function updateUser(userId, updateData) {
  const existing = await teamCClient.getUser(userId);
  if (!existing) {
    const err = new Error(`User with ID '${userId}' not found.`);
    err.status = 404;
    err.code = "NOT_FOUND";
    throw err;
  }

  if (updateData.role && !VALID_ROLES.includes(updateData.role)) {
    const err = new Error(`Invalid role '${updateData.role}'. Allowed roles: ${VALID_ROLES.join(", ")}`);
    err.status = 400;
    err.code = "VALIDATION_ERROR";
    throw err;
  }

  return teamCClient.updateUser(userId, updateData);
}

async function updateUserStatus(userId, status) {
  const normalizedStatus = typeof status === "string" ? status.toUpperCase() : null;
  if (!["ACTIVE", "DISABLED"].includes(normalizedStatus)) {
    const err = new Error("Status must be 'ACTIVE' or 'DISABLED'.");
    err.status = 400;
    err.code = "VALIDATION_ERROR";
    throw err;
  }

  const existing = await teamCClient.getUser(userId);
  if (!existing) {
    const err = new Error(`User with ID '${userId}' not found.`);
    err.status = 404;
    err.code = "NOT_FOUND";
    throw err;
  }

  return teamCClient.updateUserStatus(userId, normalizedStatus);
}

async function resetPassword(userId, newPassword) {
  if (!newPassword || typeof newPassword !== "string") {
    const err = new Error("New password is required.");
    err.status = 400;
    err.code = "VALIDATION_ERROR";
    throw err;
  }

  const existing = await teamCClient.getUser(userId);
  if (!existing) {
    const err = new Error(`User with ID '${userId}' not found.`);
    err.status = 404;
    err.code = "NOT_FOUND";
    throw err;
  }

  return teamCClient.resetPassword(userId, newPassword);
}

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  updateUserStatus,
  resetPassword,
};
