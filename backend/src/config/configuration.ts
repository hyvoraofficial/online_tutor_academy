export default () => {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error(
      'CRITICAL CONFIGURATION ERROR: JWT_SECRET environment variable must be set and at least 32 characters long.',
    );
  }

  return {
    port: parseInt(process.env.PORT || '3002', 10),
    database: {
      url: process.env.DATABASE_URL,
    },
    jwt: {
      secret: jwtSecret,
      expiresIn: process.env.JWT_EXPIRES_IN || '24h',
    },
    env: process.env.NODE_ENV || 'development',
  };
};
