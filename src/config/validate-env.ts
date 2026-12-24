export function validateEnv(config: Record<string, unknown>) {
  const secret = config.JWT_SECRET;
  if (typeof secret !== 'string' || secret.trim().length < 16) {
    throw new Error('JWT_SECRET wajib diisi di .env (minimal 16 karakter).');
  }
  return config;
}
