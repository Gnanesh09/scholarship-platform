import { prisma } from "../../database/client";

import type { NotificationType } from "../../generated/prisma/client";

import { traceOperation } from "../../observability/trace-operation";

export async function createNotification(
  userId: string,
  type: NotificationType,
  title: string,
  message: string,
) {
  return traceOperation("notification.create", () =>
    prisma.notification.create({
      data: {
        userId,
        type,
        title,
        message,
      },
    }),
  );
}

export async function listNotifications(userId: string) {
  return traceOperation("notification.list", () =>
    prisma.notification.findMany({
      where: { userId },

      orderBy: {
        createdAt: "desc",
      },

      take: 50,

      select: {
        id: true,
        type: true,
        title: true,
        message: true,
        isRead: true,
        readAt: true,
        createdAt: true,
      },
    }),
  );
}

export async function unreadCount(userId: string) {
  return prisma.notification.count({
    where: {
      userId,
      isRead: false,
    },
  });
}

export async function markAsRead(userId: string, notificationId: string) {
  return prisma.notification.updateMany({
    where: {
      id: notificationId,
      userId,
      isRead: false,
    },

    data: {
      isRead: true,
      readAt: new Date(),
    },
  });
}

export async function markAllAsRead(userId: string) {
  return prisma.notification.updateMany({
    where: {
      userId,
      isRead: false,
    },

    data: {
      isRead: true,
      readAt: new Date(),
    },
  });
}
