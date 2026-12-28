import type { RequestHandler } from "express";
import { z } from "zod";

import { Prisma } from "../../../generated/prisma/client";

import {
  addMember,
  updateMemberRole,
  removeMember,
} from "../../../modules/member/member.service";

const roleSchema = z.enum(["ADMIN", "REVIEWER", "DEVELOPER"]);

const addSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .transform((value) => value.toLowerCase()),

    role: roleSchema,
  })
  .strict();

export const addMemberController: RequestHandler = async (req, res, next) => {
  try {
    const input = addSchema.safeParse(req.body);

    if (!input.success) {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_MEMBER" },
      });

      return;
    }

    const result = await addMember(
      res.locals.organization.id,
      input.data.email,
      input.data.role,
    );

    if (result.kind !== "SUCCESS") {
      res.status(404).json({
        success: false,
        error: { code: result.kind },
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
        error: { code: "MEMBER_ALREADY_EXISTS" },
      });

      return;
    }

    next(error);
  }
};

export const updateMemberController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const id = z.string().uuid().safeParse(req.params.memberId);

    const role = roleSchema.safeParse(req.body?.role);

    if (!id.success || !role.success) {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_MEMBER_REQUEST" },
      });

      return;
    }

    const result = await updateMemberRole(
      res.locals.organization.id,
      id.data,
      role.data,
    );

    if (!result) {
      res.status(404).json({
        success: false,
        error: { code: "MEMBER_NOT_FOUND_OR_PROTECTED" },
      });

      return;
    }

    res.json({
      success: true,
      data: result,
      requestId: res.locals.requestId,
    });
  } catch (error) {
    next(error);
  }
};

export const removeMemberController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const id = z.string().uuid().safeParse(req.params.memberId);

    if (!id.success) {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_MEMBER_ID" },
      });

      return;
    }

    const removed = await removeMember(res.locals.organization.id, id.data);

    if (!removed) {
      res.status(404).json({
        success: false,
        error: { code: "MEMBER_NOT_FOUND_OR_PROTECTED" },
      });

      return;
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
};
