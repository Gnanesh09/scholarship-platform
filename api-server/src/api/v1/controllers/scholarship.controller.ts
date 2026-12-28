import type { RequestHandler, Response } from "express";
import { Prisma } from "../../../generated/prisma/client";
import { z } from "zod";
import {
  uuidSchema,
  createCampaignSchema,
  updateCampaignStatusSchema,
  submitApplicationSchema,
} from "../schemas/scholarship.schema";

import {
  createCampaign,
  listCampaigns,
  updateCampaignStatus,
  submitApplication,
  getApplication,
  listApplications,
} from "../../../modules/scholarship/scholarship.service";

function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
) {
  res.status(status).json({
    success: false,
    error: { code, message },
    requestId: res.locals.requestId,
  });
}

export const createCampaignController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const parsed = createCampaignSchema.safeParse(req.body);

    if (!parsed.success) {
      return sendError(res, 400, "VALIDATION_ERROR", "Invalid campaign data");
    }

    const campaign = await createCampaign(
      res.locals.organization.id,
      res.locals.auth.userId,
      parsed.data,
    );

    res.status(201).json({
      success: true,
      data: campaign,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};

export const listCampaignsController: RequestHandler = async (
  _req,
  res,
  next,
) => {
  try {
    const campaigns = await listCampaigns(res.locals.organization.id);

    res.status(200).json({
      success: true,
      data: campaigns,
      count: campaigns.length,
      limit: 50,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};

export const updateCampaignStatusController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const id = uuidSchema.safeParse(req.params.campaignId);
    const parsed = updateCampaignStatusSchema.safeParse(req.body);

    if (!id.success || !parsed.success) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Invalid campaign ID or status",
      );
    }

    const result = await updateCampaignStatus(
      res.locals.organization.id,
      id.data,
      parsed.data.status,
    );

    if (result.kind === "NOT_FOUND") {
      return sendError(res, 404, "CAMPAIGN_NOT_FOUND", "Campaign not found");
    }

    if (result.kind === "INVALID_TRANSITION") {
      return sendError(
        res,
        409,
        "INVALID_STATUS_TRANSITION",
        "Campaign status cannot be changed",
      );
    }

    res.status(200).json({
      success: true,
      data: result.data,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};

export const submitApplicationController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const id = uuidSchema.safeParse(req.params.campaignId);
    const parsed = submitApplicationSchema.safeParse(req.body);

    if (!id.success || !parsed.success) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Invalid application data",
      );
    }

    const result = await submitApplication(
      res.locals.apiClient.organizationId,
      id.data,
      parsed.data,
    );

    if (result.kind === "NOT_FOUND") {
      return sendError(res, 404, "CAMPAIGN_NOT_FOUND", "Campaign not found");
    }

    if (result.kind === "CAMPAIGN_NOT_OPEN") {
      return sendError(
        res,
        409,
        "CAMPAIGN_NOT_OPEN",
        "Campaign is not accepting applications",
      );
    }

    res.status(201).json({
      success: true,
      data: result.data,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return sendError(
        res,
        409,
        "TRANSACTION_CONFLICT",
        "Concurrent operation detected. Please retry.",
      );
    }

    next(error);
  }
};

export const getApplicationController: RequestHandler = async (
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

    const application = await getApplication(
      res.locals.apiClient.organizationId,
      id.data,
    );

    if (!application) {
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
      data: application,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};

const listApplicationsSchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(20),

  campaignId: z.string().uuid().optional(),

  status: z
    .enum([
      "SUBMITTED",
      "VERIFYING",
      "REVIEW_REQUIRED",
      "NEEDS_INFORMATION",
      "APPROVED",
      "REJECTED",
      "WITHDRAWN",
    ])
    .optional(),
});

export const listApplicationsController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const parsed = listApplicationsSchema.safeParse(req.query);

    if (!parsed.success) {
      return sendError(
        res,
        400,
        "INVALID_QUERY",
        "Invalid pagination or filter parameters",
      );
    }

    const { page, limit, campaignId, status } = parsed.data;

    const result = await listApplications(
      res.locals.organization.id,
      page,
      limit,
      campaignId,
      status,
    );

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,
      data: result.applications,
      pagination: result.pagination,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};
