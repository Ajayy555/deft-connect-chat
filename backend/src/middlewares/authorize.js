const { sendError } = require('../utils/apiResponse');

/**
 * Authorize middleware — restricts access to specified roles.
 * Must be used after authenticate middleware.
 * @param {...string} roles — e.g. authorize('Admin')
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) return sendError(res, 401, 'Not authenticated');
    if (!roles.includes(req.user.role)) {
      return sendError(res, 403, 'Forbidden: insufficient permissions');
    }
    next();
  };
};

module.exports = authorize;
