import { Request, Response, NextFunction } from 'express';
import { registerSchema, loginSchema, registerHospitalSchema, googleAuthSchema } from '../validators/auth.validator.js';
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

export const googleLoginHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validated = googleAuthSchema.parse(req.body);
    const result = await userService.authenticateWithGoogle(validated.idToken);

    res.status(200).json({
      status: 'success',
      message: 'Google sign-in successful',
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

export const updateProfileHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user?.id) {
      throw new UnauthorizedError('Authentication required');
    }
    const { fullName, phone } = req.body;
    const updated = await userService.updateUser(
      req.user.id,
      { fullName, phone },
      req.user
    );

    res.status(200).json({
      status: 'success',
      message: 'Profile updated successfully',
      data: { user: updated },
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
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      res.status(400).json({
        status: 'error',
        message: 'Current password and new password are required',
      });
      return;
    }
    if (String(newPassword).length < 8) {
      res.status(400).json({
        status: 'error',
        message: 'New password must be at least 8 characters long',
      });
      return;
    }

    await userService.changePassword(req.user.id, String(currentPassword), String(newPassword));

    res.status(200).json({
      status: 'success',
      message: 'Password changed successfully',
    });
  } catch (error) {
    next(error);
  }
};
