# Handshake Message Feature - Implementation Documentation

## Overview

The Handshake Message feature enables automatic establishment of initial communication between the IoT Device Management client and server after a WebSocket connection is established. This feature follows existing command patterns similar to Subscribe and Ping commands.

## Architecture

### Core Components

1. **Handshake.ts** - Core handshake command class
   - Validates handshake configuration
   - Builds handshake messages with clientId, capabilities, token, and metadata
   - Supports dynamic configuration updates
   - Generates unique session IDs

2. **WebSocketManager.ts** - WebSocket connection manager
   - Manages WebSocket lifecycle (connect, disconnect, reconnect)
   - Automatically sends handshake after successful connection
   - Handles incoming messages and acknowledgments
   - Implements reconnection logic with exponential backoff
   - Provides message logging interface

3. **CommandRegistry.ts** - Command management
   - Registers and manages all command types (Handshake, Subscribe, Ping)
   - Creates command instances following the ICommand interface
   - Maintains backward compatibility with existing command patterns
   - Supports building default command sequences

4. **ConfigManager.ts** - Configuration management
   - Loads and validates configuration
   - Supports dynamic field updates (clientId, token, capabilities, metadata)
   - Provides change notification system
   - Exports/imports configuration as JSON
   - Validates required fields (WebSocket URL, clientId)

5. **UILogger.ts** - UI logging system
   - Logs all handshake messages and server responses
   - Supports multiple log levels (debug, info, warn, error)
   - Real-time log event notifications
   - Log export in JSON and CSV formats
   - Category-based log filtering

6. **IoTDeviceManager.ts** - Main application orchestrator
   - Coordinates all components
   - Provides simplified API for application usage
   - Manages connection lifecycle
   - Exposes logger, config manager, and command registry

## Implementation Details

### Handshake Message Structure

```json
{
  "type": "Handshake",
  "clientId": "iot-device-001",
  "capabilities": ["messaging", "logging", "telemetry", "commands"],
  "token": "auth-token-optional",
  "session": {
    "id": "iot-device-001-1234567890-abc123",
    "timestamp": 1234567890000
  },
  "metadata": {
    "version": "1.0.0",
    "platform": "web",
    "userAgent": "Mozilla/5.0...",
    "timezone": "UTC"
  }
}
```

### Automatic Handshake Flow

1. **Connection Established** - WebSocket `onopen` event triggered
2. **Handshake Validation** - Configuration validated for required fields
3. **Handshake Built** - Handshake message constructed with current config
4. **Message Sent** - Handshake JSON sent to server
5. **Message Logged** - "Handshake sent" logged to UI
6. **Response Handled** - Server response processed when received
7. **Acknowledgment Logged** - Server acknowledgment logged to UI

### Configuration Support

The implementation supports dynamic field configuration:

```typescript
// Configuration file (config/default-config.json)
{
  "handshake": {
    "clientId": "iot-device-001",
    "token": "auth-token",
    "capabilities": ["messaging", "logging"],
    "metadata": {
      "version": "1.0.0",
      "platform": "web"
    }
  }
}
```

### Dynamic Configuration Updates

```typescript
// Update configuration at runtime
manager.updateHandshakeConfig({
  clientId: 'new-device-id',
  token: 'new-token',
  capabilities: ['messaging', 'telemetry']
});
```

## Validation

### Handshake Validation

- **clientId**: Required, non-empty string
- **token**: Optional, any string
- **capabilities**: Optional, array of strings
- **metadata**: Optional, any object

### Errors Handled

- Missing or empty clientId → Error: "clientId is required and must not be empty"
- WebSocket not connected → Error: "WebSocket is not connected"
- Invalid configuration JSON → Error: "Invalid configuration JSON: [error details]"

## Logging

All handshake events are logged to the UI logger:

- **"Handshake sent"** - When handshake message is sent (info level)
- **"Handshake acknowledged"** - When server responds (info level)
- **Handshake errors** - When errors occur (error level)

### Log Entry Format

```typescript
{
  id: "log-1234567890-abc123",
  timestamp: 1234567890000,
  level: "info",
  category: "Handshake",
  message: "Handshake message sent to server",
  data: { /* handshake message data */ },
  formattedTime: "14:30:45.123"
}
```

## Backward Compatibility

The implementation maintains full backward compatibility:

- **Existing Subscribe command** - Continues to work unchanged
- **Existing Ping command** - Continues to work unchanged
- **ICommand interface** - Extended with generic implementation
- **No breaking changes** - All existing APIs remain functional
- **Opt-in feature** - Handshake is automatic but can be disabled via configuration

## Usage Examples

### Basic Connection with Handshake

```typescript
import { IoTDeviceManager } from './IoTDeviceManager';

const config = {
  websocket: { url: 'ws://localhost:8080' },
  handshake: { clientId: 'device-001' },
  features: { enableAutoHandshake: true }
};

const manager = new IoTDeviceManager(config);
await manager.connect(); // Handshake sent automatically
```

### Access Handshake Logs

```typescript
const logger = manager.getLogger();
const logs = logger.getLogs();
const handshakeLogs = logs.filter(l => l.category === 'Handshake');
console.log(handshakeLogs);
```

### Update Configuration Dynamically

```typescript
manager.updateHandshakeConfig({
  clientId: 'new-device-id',
  token: 'new-auth-token'
});
```

### Export Logs

```typescript
// Export as JSON
const jsonLogs = manager.exportLogs('json');

// Export as CSV
const csvLogs = manager.exportLogs('csv');
```

## File Structure

```
iot-device-management/
├── src/
│   ├── commands/
│   │   ├── Handshake.ts          # Handshake command class
│   │   └── CommandRegistry.ts    # Command registry
│   ├── config/
│   │   └── ConfigManager.ts      # Configuration manager
│   ├── logging/
│   │   └── UILogger.ts           # UI logger
│   ├── WebSocketManager.ts       # WebSocket manager
│   └── IoTDeviceManager.ts       # Main application manager
├── config/
│   └── default-config.json       # Default configuration
├── examples/
│   └── usage-examples.ts         # Usage examples
└── docs/
    └── HANDSHAKE_IMPLEMENTATION.md  # This file
```

## Testing Recommendations

1. **Connection Test** - Verify handshake is sent on connection
2. **Validation Test** - Verify validation errors for missing clientId
3. **Logging Test** - Verify handshake messages appear in UI logs
4. **Configuration Test** - Verify dynamic config updates work
5. **Reconnection Test** - Verify handshake is resent on reconnection
6. **Backward Compatibility Test** - Verify existing Subscribe/Ping commands work

## Future Enhancements

- Implement retry logic for failed handshakes
- Add handshake timeout configuration
- Support server-side handshake validation
- Add metrics tracking for handshake performance
- Implement custom handshake field mapping
- Support different handshake strategies based on server version

## Migration Guide

No migration needed - this is a new feature. Existing code continues to work unchanged.

### For New Implementations

1. Initialize `IoTDeviceManager` with your configuration
2. Call `connect()` to establish WebSocket connection
3. Use `getLogger()` to access handshake logs
4. Use `updateHandshakeConfig()` to modify configuration at runtime

### For Existing Implementations

Continue using your current WebSocket and command patterns. The handshake feature is additive and non-breaking.
