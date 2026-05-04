import jwt, { SignOptions } from 'jsonwebtoken';

export interface TokenPayload {
  userId: string;
  tokenVersion?: number;
}

export const generateToken = (
  userId: string,
  ttl: SignOptions['expiresIn'],
  secret: string,
  tokenVersion?: number,
) => {
  const payload: TokenPayload = {
    userId,
    ...(tokenVersion !== undefined && { tokenVersion }),
  };

  return jwt.sign(payload, secret, { expiresIn: ttl });
};

export const verifyToken = (
  token: string,
  secret: string,
): TokenPayload | null => {
  try {
    return jwt.verify(token, secret) as TokenPayload;
  } catch {
    return null;
  }
};
