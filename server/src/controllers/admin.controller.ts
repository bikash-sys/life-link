import { Request, Response, NextFunction } from 'express';
import { userService } from '../services/user.service.js';
import { HospitalApprovalStatus } from '../types/user.types.js';
import { RequestService } from '../services/request.service.js';
import { listRequestsQuerySchema, requestActionNotesSchema } from '../validators/request.validator.js';

const requestService = new RequestService();

export const listUsersHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const role = req.query.role as any;
    const status = req.query.status as any;
    const search = req.query.search as string | undefined;
    const createdFrom = req.query.createdFrom as string | undefined;
    const createdTo = req.query.createdTo as string | undefined;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;
    const offset = req.query.offset ? parseInt(req.query.offset as string, 10) : undefined;

    const result = await userService.listUsers({
      role,
      status,
      search,
      createdFrom,
      createdTo,
      limit,
      offset,
    });

    res.status(200).json({
      status: 'success',
      data: result.data,
      total: result.total,
    });
  } catch (error) {
    next(error);
  }
};

export const getUserDetailsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const details = await userService.getUserDetailsWithHistory(id);

    res.status(200).json({
      status: 'success',
      data: details,
    });
  } catch (error) {
    next(error);
  }
};

export const updateUserHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { fullName, phone, status, role, hospitalName, contactPerson, address } = req.body;

    const updated = await userService.updateUser(
      id,
      { fullName, phone, status, role, hospitalName, contactPerson, address },
      req.user!
    );

    res.status(200).json({
      status: 'success',
      message: 'Account updated successfully',
      data: { user: updated },
    });
  } catch (error) {
    next(error);
  }
};

export const resetUserPasswordHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { newPassword } = req.body;

    await userService.resetUserPassword(id, newPassword, req.user!);

    res.status(200).json({
      status: 'success',
      message: 'Account password reset successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const deleteUserHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    await userService.deleteUser(id, req.user!);

    res.status(200).json({
      status: 'success',
      message: 'User account deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const listHospitalsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const rawStatus = req.query.status as string | undefined;
    const search = req.query.search as string | undefined;
    let status: HospitalApprovalStatus | undefined = undefined;

    if (rawStatus && ['PENDING', 'APPROVED', 'REJECTED'].includes(rawStatus.toUpperCase())) {
      status = rawStatus.toUpperCase() as HospitalApprovalStatus;
    }

    const hospitals = await userService.listHospitalApplications(status, search);

    res.status(200).json({
      status: 'success',
      data: { hospitals },
    });
  } catch (error) {
    next(error);
  }
};

export const getHospitalDetailsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const details = await userService.getHospitalDetailsWithActivity(id);

    res.status(200).json({
      status: 'success',
      data: details,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminStatsHandler = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const stats = await userService.getAdminStats();

    res.status(200).json({
      status: 'success',
      data: { stats },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminOverviewHandler = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const overview = await userService.getAdminOverview();

    res.status(200).json({
      status: 'success',
      data: overview,
    });
  } catch (error) {
    next(error);
  }
};

export const approveHospitalHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const hospital = await userService.approveHospital(id);

    res.status(200).json({
      status: 'success',
      message: 'Hospital application approved successfully',
      data: { hospital },
    });
  } catch (error) {
    next(error);
  }
};

export const rejectHospitalHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : undefined;
    const hospital = await userService.rejectHospital(id, reason);

    res.status(200).json({
      status: 'success',
      message: 'Hospital application rejected successfully',
      data: { hospital },
    });
  } catch (error) {
    next(error);
  }
};

export const listAllRequestsAdminHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const query = listRequestsQuerySchema.parse(req.query);
    const result = await requestService.listRequests(query, req.user!);

    let items = result.data;
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const dateFilter = typeof req.query.date === 'string' ? req.query.date.trim() : '';

    if (search) {
      items = items.filter((r) => {
        const firstItem = r.items?.[0];
        return (
          r.id.toLowerCase().includes(search) ||
          (r.requestNumber && r.requestNumber.toLowerCase().includes(search)) ||
          (r.requesterName && r.requesterName.toLowerCase().includes(search)) ||
          (r.requesterEmail && r.requesterEmail.toLowerCase().includes(search)) ||
          (r.facilityName && r.facilityName.toLowerCase().includes(search)) ||
          (firstItem?.bloodGroup && firstItem.bloodGroup.toLowerCase().includes(search)) ||
          (firstItem?.medicineName && firstItem.medicineName.toLowerCase().includes(search))
        );
      });
    }

    if (dateFilter) {
      items = items.filter((r) => {
        const createdIso = new Date(r.createdAt).toISOString().split('T')[0];
        return createdIso === dateFilter;
      });
    }

    res.status(200).json({
      status: 'success',
      data: items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const getRequestDetailsAdminHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const record = await requestService.getRequestById(id, req.user!);

    res.status(200).json({
      status: 'success',
      data: record,
    });
  } catch (error) {
    next(error);
  }
};

export const approveRequestAdminHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const body = requestActionNotesSchema.parse(req.body);
    const noteText = body.notes
      ? `${body.notes} (Admin: ${req.user!.email})`
      : `Approved by administrator (${req.user!.email})`;
    const updated = await requestService.approveRequest(id, noteText, req.user!);

    res.status(200).json({
      status: 'success',
      message: 'Request approved by administrator',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

export const rejectRequestAdminHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const body = requestActionNotesSchema.parse(req.body);
    const noteText = body.notes
      ? `${body.notes} (Admin: ${req.user!.email})`
      : `Rejected by administrator (${req.user!.email})`;
    const updated = await requestService.rejectRequest(id, noteText, req.user!);

    res.status(200).json({
      status: 'success',
      message: 'Request rejected by administrator',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

export const cancelRequestAdminHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const body = requestActionNotesSchema.parse(req.body);
    const noteText = body.notes
      ? `${body.notes} (Admin: ${req.user!.email})`
      : `Cancelled by administrator (${req.user!.email})`;
    const updated = await requestService.cancelRequest(id, noteText, req.user!);

    res.status(200).json({
      status: 'success',
      message: 'Request cancelled by administrator',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};
