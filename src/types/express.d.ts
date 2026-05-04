import 'express-serve-static-core';

declare module 'express-serve-static-core' {
  interface Request {
    user?: {
      id: string;
      name?: string | null;
      email?: string;
      role: 'user' | 'admin';
      isEmailVerified?: boolean;
      tokenVersion?: number;
    };
  }
}
