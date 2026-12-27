import { rateLimit } from "express-rate-limit";

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 10,

  standardHeaders: "draft-8",
  legacyHeaders: false,

  handler: (_req, res) => {
    res.status(429).json({
      success: false,

      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many requests. Try again later.",
      },

      requestId: res.locals.requestId,
    });
  },
});

export const apiKeyIpRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,

  standardHeaders: "draft-8",
  legacyHeaders: false,

  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: "IP_RATE_LIMIT_EXCEEDED",
        message: "Too many requests from this IP address",
      },
      requestId: res.locals.requestId,
    });
  },
});

export const apiKeyRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,

  standardHeaders: "draft-8",
  legacyHeaders: false,

  keyGenerator: (_req, res) => {
    return res.locals.apiClient.apiKeyId;
  },

  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: "API_KEY_RATE_LIMIT_EXCEEDED",
        message: "API key request limit exceeded",
      },
      requestId: res.locals.requestId,
    });
  },
});
