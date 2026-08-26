const User = require('../models/User');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashRefreshToken,
  compareRefreshToken,
  setRefreshCookie,
  clearRefreshCookie,
} = require('../utils/tokens');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password +refreshTokenHash');
  if (!user) return sendError(res, 401, 'Invalid email or password');

  const valid = await user.comparePassword(password);
  if (!valid) return sendError(res, 401, 'Invalid email or password');

  const payload = { _id: user._id.toString(), role: user.role, email: user.email };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  // Hash and store refresh token
  user.refreshTokenHash = await hashRefreshToken(refreshToken);
  await user.save();

  setRefreshCookie(res, refreshToken);

  sendSuccess(res, 200, {
    accessToken,
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl,
      isOnline: user.isOnline,
    },
  });
});

// POST /api/auth/refresh
const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) return sendError(res, 401, 'No refresh token');

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    return sendError(res, 401, 'Invalid or expired refresh token');
  }

  const user = await User.findById(payload._id).select('+refreshTokenHash');
  if (!user || !user.refreshTokenHash) {
    // Token reuse after logout — invalidate
    return sendError(res, 401, 'Session invalidated');
  }

  const valid = await compareRefreshToken(token, user.refreshTokenHash);
  if (!valid) {
    // Theft detection — wipe all sessions
    user.refreshTokenHash = null;
    await user.save();
    clearRefreshCookie(res);
    return sendError(res, 401, 'Refresh token reuse detected — all sessions invalidated');
  }

  // Rotate tokens
  const newPayload = { _id: user._id.toString(), role: user.role, email: user.email };
  const newAccessToken = signAccessToken(newPayload);
  const newRefreshToken = signRefreshToken(newPayload);

  user.refreshTokenHash = await hashRefreshToken(newRefreshToken);
  await user.save();

  setRefreshCookie(res, newRefreshToken);
  sendSuccess(res, 200, { accessToken: newAccessToken });
});

// POST /api/auth/logout
const logout = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+refreshTokenHash');
  if (user) {
    user.refreshTokenHash = null;
    await user.save();
  }
  clearRefreshCookie(res);
  sendSuccess(res, 200, null, 'Logged out');
});

module.exports = { login, refresh, logout };
