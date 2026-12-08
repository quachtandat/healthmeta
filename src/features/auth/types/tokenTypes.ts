export type AuthToken = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  userId?: string;
};
