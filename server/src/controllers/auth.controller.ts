import { Request, Response, NextFunction } from 'express';
import {
  registerSchema,
  loginSchema,
  registerHospitalSchema,
  updateProfileSchema,
  changePasswordSchema,
} from '../validators/auth.validator.js';
import { userService } from '../services/user.service.js';
import { UnauthorizedError } from '../errors/appError.js';

export const registerHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validated = registerSchema.parse(req.body);
    const result = await userService.register(validated);

    res.status(201).json({
      status: 'success',
      message: 'User registered successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const registerHospitalHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validated = registerHospitalSchema.parse(req.body);
    const result = await userService.registerHospital(validated);

    res.status(201).json({
      status: 'success',
      message: result.message,
      data: result.hospital,
    });
  } catch (error) {
    next(error);
  }
};

export const loginHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validated = loginSchema.parse(req.body);
    const result = await userService.login(validated);

    res.status(200).json({
      status: 'success',
      message: 'Login successful',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getMeHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user?.id) {
      throw new UnauthorizedError('Authentication required');
    }

    const user = await userService.getUserProfile(req.user.id);

    res.status(200).json({
      status: 'success',
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

export const updateMeHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user?.id) {
      throw new UnauthorizedError('Authentication required');
    }

    const validated = updateProfileSchema.parse(req.body);
    const user = await userService.updateUserProfile(req.user.id, validated);

    res.status(200).json({
      status: 'success',
      message: 'Profile settings updated successfully',
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

export const changePasswordHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user?.id) {
      throw new UnauthorizedError('Authentication required');
    }

    const validated = changePasswordSchema.parse(req.body);
    await userService.changePassword(
      req.user.id,
      validated.currentPassword,
      validated.newPassword
    );

    res.status(200).json({
      status: 'success',
      message: 'Password updated successfully',
    });
  } catch (error) {
    next(error);
  }
};
