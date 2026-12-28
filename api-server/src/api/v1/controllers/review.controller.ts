import type { RequestHandler, Response } from "express";

import { z } from "zod";

import { reviewSchema } from "../schemas/review.schema";

import {
  getApplicationReview,
  decideApplication,
  getReviewHistory,
  getCampaignBudget,
  ReviewConflictError,
} from "../../../modules/review/review.service";

const uuidSchema = z.string().uuid();

function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
) {
  res.status(status).json({
    success: false,
    error: {
      code,
      message,
    },
    requestId: res.locals.requestId,
  });
}

// --------------------------------------------------
// Review details
// --------------------------------------------------

export const getApplicationReviewController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const id = uuidSchema.safeParse(req.params.applicationId);

    if (!id.success) {
      return sendError(
        res,
        400,
        "INVALID_APPLICATION_ID",
        "Invalid application ID",
      );
    }

    const result = await getApplicationReview(
      res.locals.organization.id,
      id.data,
    );

    if (!result) {
      return sendError(
        res,
        404,
        "APPLICATION_NOT_FOUND",
        "Application not found",
      );
    }

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,
      data: result,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};

// --------------------------------------------------
// Submit decision
// --------------------------------------------------

export const decideApplicationController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const id = uuidSchema.safeParse(req.params.applicationId);

    const parsed = reviewSchema.safeParse(req.body);

    if (!id.success || !parsed.success) {
      return sendError(res, 400, "INVALID_REVIEW", "Invalid review request");
    }

    const result = await decideApplication(
      res.locals.organization.id,
      id.data,
      res.locals.auth.userId,
      parsed.data,
    );

    if (result.kind === "NOT_FOUND") {
      return sendError(
        res,
        404,
        "APPLICATION_NOT_FOUND",
        "Application not found",
      );
    }

    if (result.kind === "MISSING_DOCUMENTS") {
      res.status(409).json({
        success: false,

        error: {
          code: "MISSING_DOCUMENTS",
          message: "Required documents are missing",
          missingDocuments: result.missing,
        },

        requestId: res.locals.requestId,
      });

      return;
    }

    if (result.kind !== "SUCCESS") {
      return sendError(
        res,
        409,
        result.kind,
        "Application cannot be reviewed in its current state",
      );
    }

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,
      data: result.data,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    if (error instanceof ReviewConflictError) {
      return sendError(
        res,
        409,
        error.code,
        "Decision could not be applied. Check the application and available budget.",
      );
    }

    next(error);
  }
};

// --------------------------------------------------
// Review history
// --------------------------------------------------

export const getReviewHistoryController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const id = uuidSchema.safeParse(req.params.applicationId);

    if (!id.success) {
      return sendError(
        res,
        400,
        "INVALID_APPLICATION_ID",
        "Invalid application ID",
      );
    }

    const reviews = await getReviewHistory(res.locals.organization.id, id.data);

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,
      data: reviews,
      count: reviews.length,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};

// --------------------------------------------------
// Campaign budget
// --------------------------------------------------

export const getCampaignBudgetController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const id = uuidSchema.safeParse(req.params.campaignId);

    if (!id.success) {
      return sendError(res, 400, "INVALID_CAMPAIGN_ID", "Invalid campaign ID");
    }

    const budget = await getCampaignBudget(res.locals.organization.id, id.data);

    if (!budget) {
      return sendError(res, 404, "CAMPAIGN_NOT_FOUND", "Campaign not found");
    }

    res.status(200).json({
      success: true,
      data: budget,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};
