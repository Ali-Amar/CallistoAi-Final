/**
 * Secure Deployment Configuration
 * Only exposes /health endpoint for deployed services
 */

import * as fs from 'fs';
import * as path from 'path';
import { logger } from '../utils/logger.js';

export interface SecureDeploymentConfig {
  serviceName: string;
  port: number;
  healthEndpoint: string;
  ddnsEnabled: boolean;
  ddnsDomain?: string;
}

/**
 * Generate nginx configuration for secure deployment
 * Only exposes health endpoint, blocks all other routes
 */
export function generateNginxConfig(config: SecureDeploymentConfig): string {
  const { serviceName, port, healthEndpoint, ddnsEnabled, ddnsDomain } = config;
  
  const domain = ddnsEnabled && ddnsDomain ? ddnsDomain : `${serviceName}.localhost`;

  return `
# Secure deployment configuration for ${serviceName}
# Only exposes ${healthEndpoint} endpoint

upstream ${serviceName}_backend {
    server localhost:${port};
    keepalive 32;
}

# Rate limiting
limit_req_zone $binary_remote_addr zone=${serviceName}_limit:10m rate=10r/s;

server {
    listen 80;
    server_name ${domain};

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Health endpoint - ONLY allowed endpoint
    location ${healthEndpoint} {
        limit_req zone=${serviceName}_limit burst=20 nodelay;
        
        proxy_pass http://${serviceName}_backend${healthEndpoint};
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Timeouts
        proxy_connect_timeout 5s;
        proxy_send_timeout 10s;
        proxy_read_timeout 10s;
        
        # Only allow GET requests
        limit_except GET {
            deny all;
        }
    }

    # Block all other routes
    location / {
        return 403 '{"error": "Forbidden", "message": "Only health endpoint is accessible"}';
        add_header Content-Type application/json;
    }

    # Custom error pages
    error_page 403 /403.json;
    location = /403.json {
        internal;
        return 403 '{"error": "Forbidden", "message": "This endpoint is not accessible"}';
        add_header Content-Type application/json;
    }

    error_page 404 /404.json;
    location = /404.json {
        internal;
        return 404 '{"error": "Not Found", "message": "The requested resource does not exist"}';
        add_header Content-Type application/json;
    }
}

${
  ddnsEnabled
    ? `
# HTTPS configuration (if SSL certificates are available)
server {
    listen 443 ssl http2;
    server_name ${domain};

    # SSL configuration (certificates should be provided by Let's Encrypt or similar)
    ssl_certificate /etc/letsencrypt/live/${domain}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${domain}/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    # Health endpoint - ONLY allowed endpoint
    location ${healthEndpoint} {
        limit_req zone=${serviceName}_limit burst=20 nodelay;
        
        proxy_pass http://${serviceName}_backend${healthEndpoint};
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Timeouts
        proxy_connect_timeout 5s;
        proxy_send_timeout 10s;
        proxy_read_timeout 10s;
        
        # Only allow GET requests
        limit_except GET {
            deny all;
        }
    }

    # Block all other routes
    location / {
        return 403 '{"error": "Forbidden", "message": "Only health endpoint is accessible"}';
        add_header Content-Type application/json;
    }

    error_page 403 404 /error.json;
    location = /error.json {
        internal;
        return 403 '{"error": "Forbidden"}';
        add_header Content-Type application/json;
    }
}

# Redirect HTTP to HTTPS
server {
    listen 80;
    server_name ${domain};
    return 301 https://$server_name$request_uri;
}
`
    : ''
}
`;
}

/**
 * Generate Docker Compose override for secure deployment
 */
export function generateDockerComposeOverride(config: SecureDeploymentConfig): string {
  const { serviceName, port } = config;

  return `
version: '3.8'

services:
  ${serviceName}:
    restart: unless-stopped
    environment:
      - NODE_ENV=production
      - SECURE_MODE=true
      - PORT=${port}
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:${port}/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s
    deploy:
      resources:
        limits:
          cpus: '1.0'
          memory: 512M
        reservations:
          cpus: '0.5'
          memory: 256M

  nginx:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/conf.d/${serviceName}.conf:ro
      - /etc/letsencrypt:/etc/letsencrypt:ro
    depends_on:
      - ${serviceName}
    healthcheck:
      test: ["CMD", "nginx", "-t"]
      interval: 30s
      timeout: 10s
      retries: 3
`;
}

/**
 * Save secure deployment configuration to disk
 */
export async function saveSecureDeploymentConfig(
  config: SecureDeploymentConfig,
  outputDir: string
): Promise<{ nginxPath: string; dockerComposePath: string }> {
  try {
    // Ensure output directory exists
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Generate configurations
    const nginxConfig = generateNginxConfig(config);
    const dockerComposeOverride = generateDockerComposeOverride(config);

    // Save files
    const nginxPath = path.join(outputDir, 'nginx.conf');
    const dockerComposePath = path.join(outputDir, 'docker-compose.secure.yml');

    fs.writeFileSync(nginxPath, nginxConfig, 'utf-8');
    fs.writeFileSync(dockerComposePath, dockerComposeOverride, 'utf-8');

    logger.info('Secure deployment configuration saved', {
      nginxPath,
      dockerComposePath,
      serviceName: config.serviceName,
    });

    return { nginxPath, dockerComposePath };
  } catch (error) {
    logger.error('Failed to save secure deployment configuration:', error);
    throw error;
  }
}

/**
 * Update DDNS record for deployed service
 */
export async function updateDDNSRecord(
  serviceName: string,
  ipAddress: string,
  ddnsProvider: string = 'duckdns'
): Promise<void> {
  try {
    // Example: DuckDNS update
    if (ddnsProvider === 'duckdns') {
      const token = process.env.DUCKDNS_TOKEN;
      if (!token) {
        throw new Error('DUCKDNS_TOKEN not configured');
      }

      const domain = `${serviceName}.duckdns.org`;
      const updateUrl = `https://www.duckdns.org/update?domains=${serviceName}&token=${token}&ip=${ipAddress}`;

      // Make HTTP request to update DDNS
      const response = await fetch(updateUrl);
      const result = await response.text();

      if (result.trim() === 'OK') {
        logger.info('DDNS record updated successfully', { domain, ipAddress });
      } else {
        throw new Error(`DDNS update failed: ${result}`);
      }
    }
    // Add support for other DDNS providers (No-IP, Dynu, etc.)
  } catch (error) {
    logger.error('Failed to update DDNS record:', error);
    throw error;
  }
}

/**
 * Validate deployed service health endpoint
 */
export async function validateHealthEndpoint(
  url: string,
  maxRetries: number = 3,
  retryDelayMs: number = 2000
): Promise<boolean> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      logger.info(`Validating health endpoint (attempt ${attempt}/${maxRetries})`, { url });

      const response = await fetch(url, {
        method: 'GET',
        headers: { 'User-Agent': 'CallistoAI-HealthCheck' },
        signal: AbortSignal.timeout(5000),
      });

      if (response.ok) {
        const body = await response.json();
        logger.info('Health endpoint validation successful', { url, body });
        return true;
      }

      logger.warn(`Health endpoint returned status ${response.status}`, {
        url,
        attempt,
      });
    } catch (error: any) {
      logger.warn(`Health endpoint validation failed (attempt ${attempt})`, {
        url,
        error: error.message,
      });
    }

    if (attempt < maxRetries) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }

  logger.error('Health endpoint validation failed after all retries', { url });
  return false;
}

export const secureDeploymentService = {
  generateNginxConfig,
  generateDockerComposeOverride,
  saveSecureDeploymentConfig,
  updateDDNSRecord,
  validateHealthEndpoint,
};
