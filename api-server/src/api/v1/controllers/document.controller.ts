import type { RequestHandler } from "express";
import { z } from "zod";

import { Prisma } from "../../../generated/prisma/client";

import {
  saveDocument,
  extractDocument,
} from "../../../modules/document/document.service";

export const uploadDocumentController: RequestHandler =
  async (req, res, next) => {
    try {
      const parsed = z.object({
        applicationId: z.string().uuid(),
        documentType: z.string().min(1).max(100),
      }).safeParse(req.params);

      if (!parsed.success || !req.file) {
        res.status(400).json({
          success: false,
          error: {
            code: "INVALID_DOCUMENT_REQUEST",
            message: "Invalid upload request",
          },
          requestId: res.locals.requestId,
        });

        return;
      }

      const result = await saveDocument(
        res.locals.apiClient.organizationId,
        parsed.data.applicationId,
        parsed.data.documentType,
        req.file,
      );

      if (result.kind !== "SUCCESS") {
        res.status(
          result.kind === "NOT_FOUND" ? 404 :
          result.kind === "INVALID_STATUS" ? 409 : 400,
        ).json({
          success: false,
          error: {
            code: result.kind,
            message: "Unable to upload document",
          },
          requestId: res.locals.requestId,
        });

        return;
      }

      res.status(201).json({
        success: true,
        data: result.data,
        requestId: res.locals.requestId,
      });

    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        res.status(409).json({
          success: false,
          error: {
            code: "DOCUMENT_ALREADY_EXISTS",
            message: "Document already uploaded",
          },
          requestId: res.locals.requestId,
        });

        return;
      }

      next(error);
    }
  };

export const extractDocumentController: RequestHandler =
  async (req, res, next) => {
    try {
      const parsed = z.object({
        applicationId: z.string().uuid(),
        documentId: z.string().uuid(),
      }).safeParse(req.params);

      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "INVALID_DOCUMENT_ID",
            message: "Invalid identifiers",
          },
          requestId: res.locals.requestId,
        });

        return;
      }

      const result = await extractDocument(
        res.locals.organization.id,
        parsed.data.applicationId,
        parsed.data.documentId,
      );

      res.setHeader("Cache-Control", "no-store");

      if (result.kind !== "SUCCESS") {
        res.status(
          result.kind === "NOT_FOUND" ? 404 : 502,
        ).json({
          success: false,
          error: {
            code: result.kind,
            message: "Document extraction unavailable",
          },
          requestId: res.locals.requestId,
        });

        return;
      }

      res.status(200).json({
        success: true,
        cached: result.cached,
        data: result.data,
        requestId: res.locals.requestId,
      });

    } catch (error) {
      next(error);
    }
  };