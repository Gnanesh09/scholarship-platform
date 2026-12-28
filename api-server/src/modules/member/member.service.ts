import { prisma } from "../../database/client";

import { traceOperation } from "../../observability/trace-operation";

type MemberRole = "ADMIN" | "REVIEWER" | "DEVELOPER";

// Add existing platform user

export async function addMember(
  organizationId: string,
  email: string,
  role: MemberRole,
) {
  return traceOperation("member.add", async () => {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { email },

        select: {
          id: true,
          isActive: true,
        },
      });

      if (!user || !user.isActive) {
        return { kind: "USER_NOT_FOUND" } as const;
      }

      const member = await tx.organizationMember.create({
        data: {
          organizationId,
          userId: user.id,
          role,
        },

        select: {
          id: true,
          userId: true,
          role: true,
          createdAt: true,
        },
      });

      await tx.notification.create({
        data: {
          userId: user.id,
          type: "MEMBER_ADDED",
          title: "Organization membership added",
          message: `You have been added as ${role}.`,
        },
      });

      return {
        kind: "SUCCESS",
        data: member,
      } as const;
    });
  });
}

// Update member role

export async function updateMemberRole(
  organizationId: string,
  memberId: string,
  role: MemberRole,
) {
  return traceOperation("member.updateRole", async () => {
    return prisma.$transaction(async (tx) => {
      const member = await tx.organizationMember.findFirst({
        where: {
          id: memberId,
          organizationId,
          role: { not: "OWNER" },
        },
      });

      if (!member) return null;

      const result = await tx.organizationMember.updateMany({
        where: {
          id: memberId,
          organizationId,
          role: { not: "OWNER" },
        },

        data: { role },
      });

      if (result.count !== 1) return null;

      await tx.notification.create({
        data: {
          userId: member.userId,
          type: "ROLE_CHANGED",
          title: "Role updated",
          message: `Your organization role is now ${role}.`,
        },
      });

      return {
        memberId,
        role,
      };
    });
  });
}

// Remove member

export async function removeMember(organizationId: string, memberId: string) {
  return traceOperation("member.remove", async () => {
    return prisma.$transaction(async (tx) => {
      const member = await tx.organizationMember.findFirst({
        where: {
          id: memberId,
          organizationId,
          role: { not: "OWNER" },
        },
      });

      if (!member) return false;

      const result = await tx.organizationMember.deleteMany({
        where: {
          id: memberId,
          organizationId,
          role: { not: "OWNER" },
        },
      });

      if (result.count !== 1) return false;

      await tx.notification.create({
        data: {
          userId: member.userId,
          type: "MEMBER_REMOVED",
          title: "Membership removed",
          message: "Your organization membership was removed.",
        },
      });

      return true;
    });
  });
}
