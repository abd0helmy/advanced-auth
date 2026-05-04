import { catchAsync } from '../../utils/asyncHandler';
import { sendEmail } from '../../utils/email';
import { generateToken, verifyToken } from '../../utils/tokens';
import { User } from '../../models/user.model';
import { OAuth2Client } from 'google-auth-library';
import { authenticator } from 'otplib';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from './auth.schema';
import { Request, Response } from 'express';
import AppError from '../../utils/appError';
import crypto from 'crypto';

function getGoogleClient(
  clientId: string,
  clientSecret: string,
  redirectUri: string,
) {
  if (!clientId || !clientSecret || !redirectUri) {
    throw new AppError(
      'Google OAuth configuration is missing. Please set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and CLIENT_CALLBACK_URL in your environment variables.',
      500,
    );
  }

  return new OAuth2Client(clientId, clientSecret, redirectUri);
}

export const register = catchAsync(async (req: Request, res: Response) => {
  const result = registerSchema.safeParse(req.body);
  if (!result.success) {
    throw new AppError(
      'Invalid data!',
      400,
      result.error.flatten().fieldErrors,
    );
  }
  const { email, password, name } = result.data;

  const existingUser = await User.findOne({ email });

  if (existingUser) throw new AppError('Email already in use!', 409);

  const newUser = await User.create({
    email,
    password,
    name,
  });

  const verificationToken = generateToken(
    newUser._id.toString(),
    '1d',
    process.env.JWT_ACC_SECRET!,
  );

  const verificationLink = `${process.env.FRONTEND_URL}/api/auth/verify-email?token=${verificationToken}`;

  try {
    await sendEmail(
      newUser.email,
      'Please verify your email',
      `<p>Hi ${newUser.name},</p>
     <p>Please click the link below to verify your email:</p>
     <a href="${verificationLink}">Verify Email</a>`,
    );
  } catch {
    await User.findByIdAndDelete(newUser._id);
    throw new AppError(
      'Failed to send verification email. Please try again.',
      500,
    );
  }

  return res.status(201).json({
    message:
      'Registration successful! Please check your email to verify your account.',
    user: {
      id: newUser._id,
      email: newUser.email,
      name: newUser.name,
      isEmailVerified: newUser.isEmailVerified,
      role: newUser.role,
    },
  });
});

export const verifyEmail = catchAsync(async (req: Request, res: Response) => {
  const token = req.query.token as string | undefined;

  if (!token) {
    throw new AppError('Verification token is missing.', 400);
  }

  const payload = verifyToken(token, process.env.JWT_ACC_SECRET!);

  if (!payload)
    throw new AppError('Invalid or expired verification token.', 400);

  const user = await User.findById(payload.userId);

  if (!user) throw new AppError('User not found.', 404);

  if (user.isEmailVerified) {
    throw new AppError('Email is already verified.', 400);
  }

  user.isEmailVerified = true;
  await user.save();

  return res.status(200).json({
    message: 'Email verified successfully! You can now log in.',
  });
});

export const login = catchAsync(async (req: Request, res: Response) => {
  const result = loginSchema.safeParse(req.body);

  if (!result.success) {
    throw new AppError(
      'Invalid data!',
      400,
      result.error.flatten().fieldErrors,
    );
  }

  const { email, password, twoFactorCode } = result.data;

  const user = await User.findOne({ email }).select('+password');

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (user.authProvider !== 'local') {
    throw new AppError(
      'This account uses Google sign-in. Please sign in with Google.',
      400,
    );
  }

  const isPasswordValid = await user.comparePassword(password);

  if (!isPasswordValid) throw new AppError('Invalid email or password.', 401);

  if (!user.isEmailVerified)
    throw new AppError('Please verify your email.', 403);

  if (user.twoFactorEnabled) {
    if (!twoFactorCode) {
      throw new AppError('Two-factor authentication code is required.', 400);
    }

    if (!user.twoFactorSecret) {
      throw new AppError(
        'Two-factor authentication is not properly set up for this account.',
        500,
      );
    }
    const isValid = authenticator.verify({
      token: twoFactorCode,
      secret: user.twoFactorSecret,
    });
    if (!isValid) {
      throw new AppError('Invalid two-factor authentication code.', 401);
    }
  }

  const accessToken = generateToken(
    user._id.toString(),
    '15m',
    process.env.JWT_ACC_SECRET!,
    user.tokenVersion,
  );

  const refreshToken = generateToken(
    user._id.toString(),
    '7d',
    process.env.JWT_REFRESH_SECRET!,
    user.tokenVersion,
  );

  const isProduction = process.env.NODE_ENV === 'production';

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  return res.status(200).json({
    message: 'Login successful!',
    accessToken,
    user: {
      id: user._id,
      email: user.email,
      name: user.name,
      twoFactorEnabled: user.twoFactorEnabled,
      isEmailVerified: user.isEmailVerified,
      role: user.role,
    },
  });
});

export const refreshTokenHandler = catchAsync(
  async (req: Request, res: Response) => {
    const refreshToken = req.cookies?.refreshToken as string | undefined;
    if (!refreshToken) throw new AppError('Refresh token is missing.', 401);

    const payload = verifyToken(refreshToken, process.env.JWT_REFRESH_SECRET!);

    if (!payload) throw new AppError('Invalid or expired refresh token.', 401);

    const user = await User.findById(payload.userId);

    if (!user) throw new AppError('User not found.', 404);

    if (user.tokenVersion !== payload.tokenVersion) {
      throw new AppError('Token has been revoked.', 401);
    }

    const newAccessToken = generateToken(
      user._id.toString(),
      '15m',
      process.env.JWT_ACC_SECRET!,
      user.tokenVersion,
    );

    const newRefreshToken = generateToken(
      user._id.toString(),
      '7d',
      process.env.JWT_REFRESH_SECRET!,
      user.tokenVersion,
    );

    const isProduction = process.env.NODE_ENV === 'production';

    res.cookie('refreshToken', newRefreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    return res.status(200).json({
      message: 'Token refreshed successfully!',
      accessToken: newAccessToken,
    });
  },
);

export const logout = catchAsync(async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.refreshToken as string | undefined;

  if (refreshToken) {
    const payload = verifyToken(refreshToken, process.env.JWT_REFRESH_SECRET!);
    if (payload) {
      await User.findByIdAndUpdate(payload.userId, {
        $inc: { tokenVersion: 1 },
      });
    }
  }

  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  });

  return res.status(200).json({ message: 'Logged out successfully!' });
});

export const forgotPassword = catchAsync(
  async (req: Request, res: Response) => {
    const result = forgotPasswordSchema.safeParse(req.body);

    if (!result.success) {
      throw new AppError(
        'Email is required.',
        400,
        result.error.flatten().fieldErrors,
      );
    }

    const { email } = result.data;

    const user = await User.findOne({ email });

    if (!user) {
      // To prevent email enumeration, we return the same response even if the user doesn't exist.
      await new Promise((resolve) => setTimeout(resolve, 200));
      return res.status(200).json({
        message:
          'If that email is registered, you will receive a password reset link.',
      });
    }

    if (user.authProvider !== 'local') {
      throw new AppError(
        'This account uses Google sign-in. Please sign in with Google.',
        400,
      );
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = crypto
      .createHash('sha256')
      .update(rawToken)
      .digest('hex');

    user.resetPasswordToken = resetTokenHash;
    user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
    await user.save();

    const resetLink = `${process.env.FRONTEND_URL}/api/auth/reset-password?token=${rawToken}`;
    try {
      await sendEmail(
        user.email,
        'Password Reset Request',
        `<p>Hi ${user.name},</p>
       <p>You requested a password reset. Click the link below to reset your password:</p>
       <a href="${resetLink}">Reset Password</a>
       <p>If you did not request this, please ignore this email.</p>`,
      );
    } catch {
      try {
        user.resetPasswordToken = null;
        user.resetPasswordExpires = null;
        await user.save();
      } catch (cleanupError) {
        // log it, but don't let it mask the original failure
        console.error('Failed to clean up reset token:', cleanupError);
      }
      throw new AppError(
        'Failed to send password reset email. Please try again.',
        500,
      );
    }
    return res.status(200).json({
      message:
        'If that email is registered, you will receive a password reset link.',
    });
  },
);

export const resetPassword = catchAsync(async (req: Request, res: Response) => {
  const result = resetPasswordSchema.safeParse({
    token: req.query.token,
    newPassword: req.body.newPassword,
  });

  if (!result.success) {
    throw new AppError(
      'Token and new password are required.',
      400,
      result.error.flatten().fieldErrors,
    );
  }

  const { token, newPassword } = result.data;

  const resetTokenHash = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');

  const user = await User.findOne({
    resetPasswordToken: resetTokenHash,
    resetPasswordExpires: { $gt: new Date() },
  });

  if (!user) {
    throw new AppError('Invalid or expired password reset token.', 400);
  }

  user.password = newPassword;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  user.tokenVersion += 1; // Invalidate existing refresh tokens
  await user.save();

  return res.status(200).json({ message: 'Password reset successful!' });
});

export const googleAuth = catchAsync(async (req: Request, res: Response) => {
  const client = getGoogleClient(
    process.env.GOOGLE_CLIENT_ID!,
    process.env.GOOGLE_CLIENT_SECRET!,
    process.env.CLIENT_CALLBACK_URL!,
  );

  const url = client.generateAuthUrl({
    access_type: 'offline',
    scope: ['profile', 'email', 'openid'],
    prompt: 'consent',
  });

  return res.status(200).json({ url });
});

export const googleAuthCallback = catchAsync(
  async (req: Request, res: Response) => {
    const code = req.query.code as string | undefined;

    if (!code) {
      throw new AppError('Authorization code is missing.', 400);
    }

    const client = getGoogleClient(
      process.env.GOOGLE_CLIENT_ID!,
      process.env.GOOGLE_CLIENT_SECRET!,
      process.env.CLIENT_CALLBACK_URL!,
    );

    const { tokens } = await client.getToken(code);

    if (!tokens.id_token) {
      throw new AppError('Failed to retrieve ID token from Google.', 500);
    }

    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID!,
    });

    const payload = ticket.getPayload();

    const email = payload?.email;

    const emailVerified = payload?.email_verified;

    if (!email || !emailVerified) {
      throw new AppError(
        'Email not available or not verified by Google. Please use another sign-in method.',
        400,
      );
    }

    let user = await User.findOne({ email });

    if (!user) {
      user = await User.create({
        email,
        authProvider: 'google',
        name: payload?.name || email.split('@')[0],
        isEmailVerified: true,
        password: crypto.randomBytes(16).toString('hex'), // Random password since it's not used
      });
    } else {
      if (!user.isEmailVerified) {
        user.isEmailVerified = true;
        await user.save();
      }
    }

    const accessToken = generateToken(
      user._id.toString(),
      '15m',
      process.env.JWT_ACC_SECRET!,
      user.tokenVersion,
    );

    const refreshToken = generateToken(
      user._id.toString(),
      '7d',
      process.env.JWT_REFRESH_SECRET!,
      user.tokenVersion,
    );

    const isProduction = process.env.NODE_ENV === 'production';

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    return res.status(200).json({
      message: 'Login successful!',
      accessToken,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        twoFactorEnabled: user.twoFactorEnabled,
        isEmailVerified: user.isEmailVerified,
        role: user.role,
      },
    });
  },
);

export const twoFASetup = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Not authenticated' });
  }
  const authUser = req.user;

  const user = await User.findById(authUser.id);

  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const secret = authenticator.generateSecret();

  const issuer = 'NodeAuthApp';

  const otpAuthUri = authenticator.keyuri(user.email, issuer, secret);

  user.twoFactorSecret = secret;
  user.twoFactorEnabled = false;
  await user.save();

  return res.status(200).json({
    message: 'Two-factor authentication setup initiated.',
    otpAuthUri,
  });
});

export const twoFAVerify = catchAsync(async (req: Request, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Not authenticated' });
  }
  const authUser = req.user;

  const { code } = req.body as { code?: string };

  if (!code) {
    return res.status(400).json({ message: '2FA code is required' });
  }

  const user = await User.findById(authUser.id);

  if (!user || !user.twoFactorSecret) {
    return res
      .status(404)
      .json({ message: 'User not found or 2FA not set up' });
  }

  const isValid = authenticator.verify({
    token: code,
    secret: user.twoFactorSecret,
  });

  if (!isValid) {
    return res.status(400).json({ message: 'Invalid 2FA code' });
  }
  user.twoFactorEnabled = true;
  await user.save();
  return res.status(200).json({ message: '2FA verification successful' });
});
