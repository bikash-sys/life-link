import { Request, Response, NextFunction } from 'express';
import { getPrismaClient } from '../db/prisma.js';
import { InventoryService } from '../services/inventory.service.js';
import { RequestService } from '../services/request.service.js';

export interface ActivityFeedItem {
  id: string;
  category: 'BLOOD' | 'MEDICINE' | 'REQUEST' | 'FACILITY';
  type: 'blood' | 'medicine' | 'donation' | 'alert' | 'transfer';
  action: string;
  title: string;
  detail: string;
  timestamp: string;
  actorName: string;
  createdAt: string;
}

function formatReadableTimestamp(date: Date): string {
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatAuditTitle(entityType: string, action: string, details: Record<string, unknown>): string {
  const readableAction = action.replace(/_/g, ' ');
  const batchNumber = details.batchNumber ? String(details.batchNumber) : '';
  const bloodGroup = details.bloodGroup ? String(details.bloodGroup) : '';

  if (batchNumber && bloodGroup) {
    return `${readableAction} — ${bloodGroup} (${batchNumber})`;
  }
  if (batchNumber) {
    return `${readableAction} — Batch ${batchNumber}`;
  }
  return `${readableAction} (${entityType.replace(/_/g, ' ')})`;
}

export const listActivitiesHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const isPostgres = process.env.STORAGE_DRIVER === 'postgres';
    const categoryFilter = typeof req.query.type === 'string' ? req.query.type.toUpperCase() : 'ALL';
    const searchFilter = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const limitParam = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 50;
    const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 100) : 50;

    let activities: ActivityFeedItem[] = [];

    if (isPostgres) {
      const prisma = getPrismaClient();

      const [auditLogs, statusHistories] = await Promise.all([
        prisma.auditLog.findMany({
          take: 50,
          orderBy: { createdAt: 'desc' },
          include: { actor: { select: { fullName: true } } },
        }),
        prisma.requestStatusHistory.findMany({
          take: 50,
          orderBy: { createdAt: 'desc' },
          include: {
            request: { select: { requestNumber: true, requestType: true, urgency: true } },
            changedByUser: { select: { fullName: true } },
          },
        }),
      ]);

      for (const log of auditLogs) {
        const d = (log.details || {}) as Record<string, unknown>;
        const isMedicine = log.entityType.includes('MEDICINE') || d.inventoryType === 'MEDICINE';
        const isRequest = log.entityType.includes('REQUEST');
        const category: ActivityFeedItem['category'] = isRequest
          ? 'REQUEST'
          : isMedicine
            ? 'MEDICINE'
            : log.entityType.includes('FACILITY')
              ? 'FACILITY'
              : 'BLOOD';

        const type: ActivityFeedItem['type'] = isMedicine
          ? 'medicine'
          : isRequest
            ? 'transfer'
            : 'blood';

        activities.push({
          id: log.id,
          category,
          type,
          action: log.action,
          title: formatAuditTitle(log.entityType, log.action, d),
          detail: d.notes
            ? String(d.notes)
            : `Entity ${log.entityType} updated (ID ${log.entityId.slice(0, 8)})`,
          timestamp: formatReadableTimestamp(log.createdAt),
          actorName: log.actor?.fullName || 'System',
          createdAt: log.createdAt.toISOString(),
        });
      }

      for (const sh of statusHistories) {
        activities.push({
          id: sh.id,
          category: 'REQUEST',
          type: sh.request.requestType === 'BLOOD' ? 'blood' : 'medicine',
          action: `STATUS_${sh.toStatus}`,
          title: `Requisition ${sh.request.requestNumber} → ${sh.toStatus}`,
          detail: sh.notes || `Urgency: ${sh.request.urgency}`,
          timestamp: formatReadableTimestamp(sh.createdAt),
          actorName: sh.changedByUser?.fullName || 'Facility Staff',
          createdAt: sh.createdAt.toISOString(),
        });
      }
    } else {
      // Read real recorded events from in-memory stores (zero fake fallback data)
      const memAuditLogs = InventoryService.getAuditLogs();
      for (const log of memAuditLogs) {
        const d = (log.details || {}) as Record<string, unknown>;
        const isMedicine = log.entityType.includes('MEDICINE') || d.inventoryType === 'MEDICINE';
        const isRequest = log.entityType.includes('REQUEST');
        const category: ActivityFeedItem['category'] = isRequest
          ? 'REQUEST'
          : isMedicine
            ? 'MEDICINE'
            : log.entityType.includes('FACILITY')
              ? 'FACILITY'
              : 'BLOOD';

        activities.push({
          id: log.id,
          category,
          type: isMedicine ? 'medicine' : isRequest ? 'transfer' : 'blood',
          action: log.action,
          title: formatAuditTitle(log.entityType, log.action, d),
          detail: d.notes
            ? String(d.notes)
            : `Recorded in ${log.entityType.replace(/_/g, ' ').toLowerCase()}`,
          timestamp: formatReadableTimestamp(log.createdAt),
          actorName: log.actorId ? `User ${log.actorId.slice(0, 8)}` : 'System',
          createdAt: log.createdAt.toISOString(),
        });
      }

      const memHistories = RequestService.getAllStatusHistory();
      for (const sh of memHistories) {
        activities.push({
          id: sh.id,
          category: 'REQUEST',
          type: sh.requestType === 'MEDICINE' ? 'medicine' : 'blood',
          action: `STATUS_${sh.toStatus}`,
          title: `Requisition ${sh.requestNumber || sh.requestId.slice(0, 8)} → ${sh.toStatus}`,
          detail: sh.notes || `Urgency: ${sh.urgency || 'NORMAL'}`,
          timestamp: formatReadableTimestamp(sh.createdAt),
          actorName: sh.changedByUserId ? `User ${sh.changedByUserId.slice(0, 8)}` : 'System',
          createdAt: sh.createdAt.toISOString(),
        });
      }
    }

    // Sort newest first
    activities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // Apply optional category & keyword filtering
    if (categoryFilter !== 'ALL' && ['BLOOD', 'MEDICINE', 'REQUEST', 'FACILITY'].includes(categoryFilter)) {
      activities = activities.filter((item) => item.category === categoryFilter);
    }

    if (searchFilter) {
      activities = activities.filter(
        (item) =>
          item.title.toLowerCase().includes(searchFilter) ||
          item.detail.toLowerCase().includes(searchFilter) ||
          item.action.toLowerCase().includes(searchFilter) ||
          item.actorName.toLowerCase().includes(searchFilter)
      );
    }

    res.status(200).json({
      status: 'success',
      data: activities.slice(0, limit),
    });
  } catch (error) {
    next(error);
  }
};
