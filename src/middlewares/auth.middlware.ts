import { Request, Response, NextFunction } from 'express';
import { catchAsync } from '../utils/asyncHandler';
import AppError from '../utils/appError';
import { verifyToken } from '../utils/tokens';
import { User } from '../models/user.model';

export const protect = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Unauthorized: No token provided', 401);
    }

    const token = authHeader.split(' ')[1];

    const payload = verifyToken(token, process.env.JWT_ACC_SECRET!);
    if (!payload)
      throw new AppError('Unauthorized: Invalid or expired token', 401);

    const user = await User.findById(payload.userId).select('+tokenVersion');
    if (!user) throw new AppError('Unauthorized: User not found', 401);

    if (user.tokenVersion !== payload.tokenVersion) {
      throw new AppError('Unauthorized: Token has been revoked', 401);
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
    };

    next();
  },
);

export const restrictTo = (...roles: ('user' | 'admin')[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new AppError('Unauthorized: No user information', 401);
    }

    if (!roles.includes(req.user.role)) {
      throw new AppError('Forbidden: Insufficient permissions', 403);
    }

    next();
  };
};
