import type { RequestHandler } from "express";

import { z } from "zod";

import {
  createVerificationJob,
  getVerificationJob,
  listVerificationJobs,
} from "../../../modules/verification/verification-job.service";

const uuidSchema = z.string().uuid();

export const createVerificationJobController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const id = uuidSchema.safeParse(req.params.applicationId);

    if (!id.success) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_APPLICATION_ID",
          message: "Invalid application ID",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    const result = await createVerificationJob(
      res.locals.organization.id,
      id.data,
      res.locals.auth.userId,
    );

    if (result.kind === "NOT_FOUND" || result.kind === "INVALID_STATUS") {
      res.status(result.kind === "NOT_FOUND" ? 404 : 409).json({
        success: false,
        error: {
          code: result.kind,
          message: "Unable to start verification",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    res.status(202).json({
      success: true,
      message:
        result.kind === "EXISTING"
          ? "Verification already in progress"
          : "Verification queued successfully",

      data: result.data,

      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};

export const getVerificationJobController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const id = uuidSchema.safeParse(req.params.jobId);

    if (!id.success) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_JOB_ID",
          message: "Invalid job ID",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    const job = await getVerificationJob(res.locals.organization.id, id.data);

    if (!job) {
      res.status(404).json({
        success: false,
        error: {
          code: "JOB_NOT_FOUND",
          message: "Verification job not found",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,
      data: job,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};

export const listVerificationJobsController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const id = uuidSchema.safeParse(req.params.applicationId);

    if (!id.success) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_APPLICATION_ID",
          message: "Invalid application ID",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    const jobs = await listVerificationJobs(
      res.locals.organization.id,
      id.data,
    );

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,
      data: jobs,
      count: jobs.length,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};
