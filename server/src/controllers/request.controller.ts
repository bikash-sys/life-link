import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  bloodMatchQuerySchema,
  createRequestSchema,
  fulfilRequestSchema,
  listRequestsQuerySchema,
  medicineMatchQuerySchema,
  rejectRequestSchema,
  requestActionNotesSchema,
} from '../validators/request.validator.js';
import { RequestService } from '../services/request.service.js';
import { MatchingService } from '../services/matching.service.js';

const requestService = new RequestService();
const matchingService = new MatchingService();
const uuidSchema = z.string().uuid('Invalid resource ID format');

export const createRequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validated = createRequestSchema.parse(req.body);
    const created = await requestService.createRequest(validated, req.user!);
    res.status(201).json({
      status: 'success',
      message: 'Request created successfully',
      data: created,
    });
  } catch (error) {
    next(error);
  }
};

export const listRequestsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const query = listRequestsQuerySchema.parse(req.query);
    const result = await requestService.listRequests(query, req.user!);
    res.status(200).json({
      status: 'success',
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const listFacilityRequestsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const facilityId = uuidSchema.parse(req.params.facilityId);
    const query = listRequestsQuerySchema.parse(req.query);
    const result = await requestService.listFacilityRequests(facilityId, query, req.user!);
    res.status(200).json({
      status: 'success',
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const getRequestByIdHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = uuidSchema.parse(req.params.id);
    const record = await requestService.getRequestById(id, req.user!);
    res.status(200).json({
      status: 'success',
      data: record,
    });
  } catch (error) {
    next(error);
  }
};

export const approveRequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = uuidSchema.parse(req.params.id);
    const body = requestActionNotesSchema.parse(req.body);
    const updated = await requestService.approveRequest(id, body.notes, req.user!);
    res.status(200).json({
      status: 'success',
      message: 'Request approved successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

export const rejectRequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = uuidSchema.parse(req.params.id);
    const body = rejectRequestSchema.parse(req.body);
    const reason = body.notes || body.reason;
    const updated = await requestService.rejectRequest(id, reason, req.user!);
    res.status(200).json({
      status: 'success',
      message: 'Request rejected successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

export const cancelRequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = uuidSchema.parse(req.params.id);
    const body = requestActionNotesSchema.parse(req.body);
    const updated = await requestService.cancelRequest(id, body.notes, req.user!);
    res.status(200).json({
      status: 'success',
      message: 'Request cancelled successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

export const fulfilRequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = uuidSchema.parse(req.params.id);
    const body = fulfilRequestSchema.parse(req.body);
    const updated = await requestService.fulfilRequest(id, body, req.user!);
    res.status(200).json({
      status: 'success',
      message: 'Request fulfilled successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

export const getRequestTransactionsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = uuidSchema.parse(req.params.id);
    const transactions = await requestService.getRequestTransactions(id, req.user!);
    res.status(200).json({
      status: 'success',
      data: transactions,
    });
  } catch (error) {
    next(error);
  }
};

export const getFacilityTransactionsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const facilityId = uuidSchema.parse(req.params.facilityId);
    const transactions = await requestService.getFacilityTransactions(facilityId, req.user!);
    res.status(200).json({
      status: 'success',
      data: transactions,
    });
  } catch (error) {
    next(error);
  }
};

export const matchBloodInventoryHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const query = bloodMatchQuerySchema.parse(req.query);
    const result = await matchingService.matchBloodInventory(query);
    res.status(200).json({
      status: 'success',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const matchMedicineInventoryHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const query = medicineMatchQuerySchema.parse(req.query);
    const result = await matchingService.matchMedicineInventory(query);
    res.status(200).json({
      status: 'success',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

