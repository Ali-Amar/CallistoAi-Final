# CallistoAI User Management API Documentation

## Overview

This document provides complete API reference for user management, authentication, and activity tracking endpoints.

**Base URL:** `http://localhost:3000/api`

**Authentication:** JWT Bearer Token in `Authorization` header

## Table of Contents

1. [Authentication](#authentication)
2. [User Management](#user-management)
3. [User Profile](#user-profile)
4. [Activity Tracking](#activity-tracking)
5. [Error Handling](#error-handling)
6. [Examples](#examples)

## Authentication

### Register User

**Endpoint:** `POST /users/register`

**Visibility:** Public

**Description:** Create a new user account with email and password

**Request Body:**
```json
{
  "email": "user@example.com",
  "name": "John Doe",
  "password": "securepassword123"
}
```

**Response:** `201 Created`
```json
{
  "message": "User created successfully",
  "user": {
    "id": "uuid-1234-5678",
    "email": "user@example.com",
    "name": "John Doe",
    "role": "developer",
    "createdAt": "2025-01-15T10:30:00Z"
  },
  "token": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Error Responses:**
- `400 Bad Request` - Invalid email or weak password
- `409 Conflict` - User already exists

**Validation Rules:**
- Email must be valid email format
- Name minimum 2 characters
- Password minimum 8 characters

---

### Login User

**Endpoint:** `POST /users/login`

**Visibility:** Public

**Description:** Authenticate user and receive JWT token

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "securepassword123"
}
```

**Response:** `200 OK`
```json
{
  "message": "Login successful",
  "user": {
    "id": "uuid-1234-5678",
    "email": "user@example.com",
    "name": "John Doe",
    "role": "developer",
    "lastLoginAt": "2025-01-15T10:30:00Z"
  },
  "token": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Error Responses:**
- `401 Unauthorized` - Invalid credentials
- `400 Bad Request` - Missing or invalid input

**Headers:**
```
Authorization: Bearer <token>
```

---

## User Management

### Get Current User Profile

**Endpoint:** `GET /users/me`

**Visibility:** Protected (Authenticated users only)

**Description:** Get authenticated user's profile information

**Response:** `200 OK`
```json
{
  "user": {
    "id": "uuid-1234-5678",
    "email": "user@example.com",
    "name": "John Doe",
    "role": "developer",
    "avatar": "https://...",
    "createdAt": "2025-01-15T10:30:00Z",
    "lastLoginAt": "2025-01-16T14:22:00Z",
    "isActive": true,
    "preferences": {
      "theme": "dark",
      "language": "en",
      "timezone": "UTC"
    }
  }
}
```

**Error Responses:**
- `401 Unauthorized` - Missing or invalid token
- `404 Not Found` - User not found

---

### Update User Profile

**Endpoint:** `PUT /users/me`

**Visibility:** Protected (Authenticated users only)

**Description:** Update user profile information

**Request Body:**
```json
{
  "name": "Jane Doe",
  "email": "newemail@example.com",
  "avatar": "data:image/png;base64,..."
}
```

**Response:** `200 OK`
```json
{
  "message": "Profile updated successfully",
  "user": {
    "id": "uuid-1234-5678",
    "email": "newemail@example.com",
    "name": "Jane Doe",
    "avatar": "https://..."
  }
}
```

**Error Responses:**
- `400 Bad Request` - Invalid input
- `401 Unauthorized` - Not authenticated
- `409 Conflict` - Email already in use

---

### Change Password

**Endpoint:** `PUT /users/me/password`

**Visibility:** Protected (Authenticated users only)

**Description:** Change user password with verification of current password

**Request Body:**
```json
{
  "currentPassword": "oldpassword123",
  "newPassword": "newpassword456"
}
```

**Response:** `200 OK`
```json
{
  "message": "Password changed successfully"
}
```

**Error Responses:**
- `400 Bad Request` - Weak password or validation failed
- `401 Unauthorized` - Current password incorrect or not authenticated

**Password Requirements:**
- Minimum 8 characters
- Cannot be same as current password

---

### Update User Preferences

**Endpoint:** `PUT /users/me/preferences`

**Visibility:** Protected (Authenticated users only)

**Description:** Update user preferences for theme, language, timezone, and notifications

**Request Body:**
```json
{
  "theme": "dark",
  "language": "es",
  "timezone": "America/New_York",
  "notifications": {
    "email": true,
    "slack": false,
    "builds": true,
    "tests": true,
    "deployments": true
  }
}
```

**Response:** `200 OK`
```json
{
  "message": "Preferences updated successfully",
  "preferences": {
    "theme": "dark",
    "language": "es",
    "timezone": "America/New_York",
    "notifications": {
      "email": true,
      "slack": false,
      "builds": true,
      "tests": true,
      "deployments": true
    }
  }
}
```

**Valid Values:**
- **theme:** `light`, `dark`, `system`
- **language:** `en`, `es`, `fr`, `de`, `it`, `pt`, `ja`, `zh`
- **timezone:** Standard IANA timezone strings
- **notifications:** Boolean flags for each notification type

---

## User Management (Admin Only)

### List All Users

**Endpoint:** `GET /users`

**Visibility:** Protected (Admin role only)

**Description:** Get paginated list of all users

**Query Parameters:**
- `limit` (optional, default: 50, max: 100) - Number of users per page
- `skip` (optional, default: 0) - Number of users to skip

**Response:** `200 OK`
```json
{
  "users": [
    {
      "id": "uuid-1",
      "email": "user1@example.com",
      "name": "User One",
      "role": "developer",
      "createdAt": "2025-01-15T10:30:00Z",
      "lastLoginAt": "2025-01-16T14:22:00Z",
      "isActive": true
    },
    {
      "id": "uuid-2",
      "email": "admin@example.com",
      "name": "Admin User",
      "role": "admin",
      "createdAt": "2025-01-01T08:00:00Z",
      "lastLoginAt": "2025-01-16T16:45:00Z",
      "isActive": true
    }
  ],
  "limit": 50,
  "skip": 0
}
```

**Error Responses:**
- `401 Unauthorized` - Not authenticated
- `403 Forbidden` - Insufficient permissions

---

### Update User (Admin)

**Endpoint:** `PUT /users/:userId`

**Visibility:** Protected (Admin role only)

**Description:** Update another user's profile (admin only)

**URL Parameters:**
- `userId` - Target user's ID

**Request Body:**
```json
{
  "name": "Updated Name",
  "email": "updated@example.com",
  "avatar": "https://..."
}
```

**Response:** `200 OK`
```json
{
  "message": "User updated successfully",
  "user": {
    "id": "uuid-1234-5678",
    "email": "updated@example.com",
    "name": "Updated Name",
    "role": "developer"
  }
}
```

**Error Responses:**
- `403 Forbidden` - Not admin
- `404 Not Found` - User not found

---

### Delete User (Admin)

**Endpoint:** `DELETE /users/:userId`

**Visibility:** Protected (Admin role only)

**Description:** Delete a user account and all associated data

**URL Parameters:**
- `userId` - User ID to delete

**Response:** `200 OK`
```json
{
  "message": "User deleted successfully"
}
```

**Error Responses:**
- `403 Forbidden` - Not admin
- `404 Not Found` - User not found

---

## Activity Tracking

### Get User Activities

**Endpoint:** `GET /users/me/activities`

**Visibility:** Protected (Authenticated users only)

**Description:** Retrieve user's activity history with optional filtering

**Query Parameters:**
- `limit` (optional, default: 50, max: 100) - Results per page
- `skip` (optional, default: 0) - Results to skip
- `action` (optional) - Filter by activity action type

**Response:** `200 OK`
```json
{
  "activities": [
    {
      "id": "activity-uuid",
      "userId": "user-uuid",
      "action": "LOGIN",
      "resource": "auth",
      "resourceId": "login-session",
      "details": {
        "browser": "Chrome",
        "os": "Windows 10"
      },
      "ipAddress": "192.168.1.100",
      "timestamp": "2025-01-16T14:22:00Z",
      "status": "success"
    },
    {
      "id": "activity-uuid-2",
      "userId": "user-uuid",
      "action": "UPDATE_PROFILE",
      "resource": "user",
      "resourceId": "user-uuid",
      "details": {
        "changedFields": ["name", "email"]
      },
      "ipAddress": "192.168.1.100",
      "timestamp": "2025-01-16T13:15:00Z",
      "status": "success"
    }
  ],
  "stats": {
    "totalActivities": 45,
    "successCount": 43,
    "failureCount": 2,
    "lastActivity": "2025-01-16T14:22:00Z"
  },
  "limit": 50,
  "skip": 0
}
```

**Supported Actions:**
- `LOGIN` - User login event
- `LOGOUT` - User logout event
- `REGISTER` - New user registration
- `UPDATE_PROFILE` - Profile information changed
- `CHANGE_PASSWORD` - Password changed
- `UPDATE_PREFERENCES` - User preferences updated
- `CREATE_API_KEY` - API key created
- `DELETE_API_KEY` - API key deleted
- `UPDATE_SECURITY` - Security settings changed
- `2FA_ENABLE` - Two-factor authentication enabled
- `2FA_DISABLE` - Two-factor authentication disabled
- `SESSION_START` - Session started
- `SESSION_END` - Session ended
- `FAILED_LOGIN` - Failed login attempt
- `PERMISSION_DENIED` - Permission denied event

**Filtering Example:**
```
GET /users/me/activities?action=LOGIN&limit=10&skip=0
```

**Error Responses:**
- `401 Unauthorized` - Not authenticated
- `500 Internal Server Error` - Server error

---

## Error Handling

### Standard Error Response

All error responses follow this format:

```json
{
  "error": "Error description",
  "code": "ERROR_CODE",
  "timestamp": "2025-01-16T14:22:00Z"
}
```

### Error Codes

| Code | Status | Description |
|------|--------|-------------|
| `INVALID_INPUT` | 400 | Request validation failed |
| `UNAUTHORIZED` | 401 | Missing or invalid authentication |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `CONFLICT` | 409 | Resource already exists |
| `SERVER_ERROR` | 500 | Internal server error |

---

## Examples

### Complete Login Flow

**1. Register new user:**
```bash
curl -X POST http://localhost:3000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "name": "John Doe",
    "password": "SecurePass123"
  }'
```

**2. Login:**
```bash
curl -X POST http://localhost:3000/api/users/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "SecurePass123"
  }'
```

Response includes token:
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**3. Access protected endpoint:**
```bash
curl -X GET http://localhost:3000/api/users/me \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

### Update User Profile

```bash
curl -X PUT http://localhost:3000/api/users/me \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "name": "Jane Doe",
    "email": "jane@example.com"
  }'
```

### Change Password

```bash
curl -X PUT http://localhost:3000/api/users/me/password \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "currentPassword": "SecurePass123",
    "newPassword": "NewSecurePass456"
  }'
```

### Get Activity Log with Filtering

```bash
curl -X GET "http://localhost:3000/api/users/me/activities?action=LOGIN&limit=10" \
  -H "Authorization: Bearer <token>"
```

### Update Preferences

```bash
curl -X PUT http://localhost:3000/api/users/me/preferences \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "theme": "dark",
    "language": "es",
    "timezone": "America/New_York",
    "notifications": {
      "email": true,
      "slack": true,
      "builds": true,
      "tests": false,
      "deployments": true
    }
  }'
```

---

## Rate Limiting

Currently, no rate limiting is enforced. In production, implement:
- 100 requests per minute for authentication endpoints
- 1000 requests per minute for authenticated endpoints
- 10000 requests per hour for API keys

---

## Security Notes

1. **Always use HTTPS** in production
2. **Tokens expire after 24 hours** - implement refresh tokens for long-lived sessions
3. **Never share tokens** - treat like passwords
4. **Use strong passwords** - minimum 8 characters, mixed case and numbers recommended
5. **Enable 2FA** - for accounts with elevated privileges

---

## Support & Issues

For issues or questions:
1. Check the error response message
2. Review this documentation
3. Check server logs
4. Contact development team

---

**Last Updated:** January 16, 2025  
**API Version:** 1.0.0  
**Status:** Production Ready
