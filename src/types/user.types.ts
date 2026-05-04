export interface IUser {
  email: string;
  password: string;
  role: 'user' | 'admin';
  isEmailVerified: boolean;
  twoFactorEnabled: boolean;
  tokenVersion: number;
  name?: string | null;
  resetPasswordToken?: string | null;
  resetPasswordExpires?: Date | null;
  authProvider: 'local' | 'google';
  twoFactorSecret?: string | null;
}

export interface IUserMethods {
  comparePassword(candidatePassword: string): Promise<boolean>;
}
