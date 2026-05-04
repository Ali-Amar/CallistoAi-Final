export function getAdapterUrl(envVarName: string, localUrl: string, remoteUrl: string): string {
  const envMode = process.env.ENV_SECRET_VALUE || 'local';
  
  // If explicitly set in environment, prefer that value (unless it's an empty string)
  if (process.env[envVarName]) {
    return process.env[envVarName] as string;
  }
  
  // Otherwise, use adapter logic based on ENV_SECRET_VALUE
  return envMode === 'remote' ? remoteUrl : localUrl;
}
