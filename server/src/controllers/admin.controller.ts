import { Request, Response, NextFunction } from 'express';
import { userService } from '../services/user.service.js';
import { HospitalApprovalStatus } from '../types/user.types.js';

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
