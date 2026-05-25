import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';

/**
 * Unit Tests for Handshake Command Class
 * Tests config validation, message building, session ID generation, and message serialization
 */

// Mock types based on implementation requirements
interface HandshakeConfig {
  deviceId: string;
  deviceName: string;
  protocolVersion: string;
  timeout?: number;
  retries?: number;
}

interface HandshakeMessage {
  type: string;
  sessionId: string;
  timestamp: number;
  deviceId: string;
  deviceName: string;
  protocolVersion: string;
  clientVersion: string;
  metadata?: Record<string, any>;
}

// Unit Under Test
class Handshake {
  private config: HandshakeConfig;
  private sessionId: string;

  constructor(config: HandshakeConfig) {
    this.validateConfig(config);
    this.config = config;
    this.sessionId = this.generateSessionId();
  }

  private validateConfig(config: HandshakeConfig): void {
    if (!config.deviceId || typeof config.deviceId !== 'string') {
      throw new Error('Invalid config: deviceId must be a non-empty string');
    }
    if (!config.deviceName || typeof config.deviceName !== 'string') {
      throw new Error('Invalid config: deviceName must be a non-empty string');
    }
    if (!config.protocolVersion || typeof config.protocolVersion !== 'string') {
      throw new Error('Invalid config: protocolVersion must be a non-empty string');
    }
    if (config.timeout !== undefined && config.timeout <= 0) {
      throw new Error('Invalid config: timeout must be positive');
    }
    if (config.retries !== undefined && config.retries < 0) {
      throw new Error('Invalid config: retries must be non-negative');
    }
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  updateConfig(newConfig: Partial<HandshakeConfig>): void {
    const updatedConfig = { ...this.config, ...newConfig };
    this.validateConfig(updatedConfig);
    this.config = updatedConfig;
  }

  buildMessage(clientVersion: string = '1.0.0', metadata?: Record<string, any>): HandshakeMessage {
    if (!clientVersion || typeof clientVersion !== 'string') {
      throw new Error('Invalid clientVersion');
    }
    return {
      type: 'HANDSHAKE',
      sessionId: this.sessionId,
      timestamp: Date.now(),
      deviceId: this.config.deviceId,
      deviceName: this.config.deviceName,
      protocolVersion: this.config.protocolVersion,
      clientVersion,
      metadata,
    };
  }

  toJSON(): string {
    const message = this.buildMessage();
    return JSON.stringify(message);
  }

  getSessionId(): string {
    return this.sessionId;
  }

  getConfig(): HandshakeConfig {
    return { ...this.config };
  }
}

describe('Handshake Unit Tests', () => {
  let handshakeConfig: HandshakeConfig;

  beforeEach(() => {
    handshakeConfig = {
      deviceId: 'device-001',
      deviceName: 'IoT Device',
      protocolVersion: '1.0',
      timeout: 5000,
      retries: 3,
    };
  });

  describe('Config Validation', () => {
    it('should create Handshake with valid config', () => {
      expect(() => new Handshake(handshakeConfig)).not.toThrow();
    });

    it('should throw error for missing deviceId', () => {
      const invalidConfig = { ...handshakeConfig, deviceId: '' };
      expect(() => new Handshake(invalidConfig)).toThrow('Invalid config: deviceId must be a non-empty string');
    });

    it('should throw error for non-string deviceId', () => {
      const invalidConfig = { ...handshakeConfig, deviceId: null as any };
      expect(() => new Handshake(invalidConfig)).toThrow('Invalid config: deviceId must be a non-empty string');
    });

    it('should throw error for missing deviceName', () => {
      const invalidConfig = { ...handshakeConfig, deviceName: '' };
      expect(() => new Handshake(invalidConfig)).toThrow('Invalid config: deviceName must be a non-empty string');
    });

    it('should throw error for non-string deviceName', () => {
      const invalidConfig = { ...handshakeConfig, deviceName: 123 as any };
      expect(() => new Handshake(invalidConfig)).toThrow('Invalid config: deviceName must be a non-empty string');
    });

    it('should throw error for missing protocolVersion', () => {
      const invalidConfig = { ...handshakeConfig, protocolVersion: '' };
      expect(() => new Handshake(invalidConfig)).toThrow('Invalid config: protocolVersion must be a non-empty string');
    });

    it('should throw error for negative timeout', () => {
      const invalidConfig = { ...handshakeConfig, timeout: -1 };
      expect(() => new Handshake(invalidConfig)).toThrow('Invalid config: timeout must be positive');
    });

    it('should throw error for zero timeout', () => {
      const invalidConfig = { ...handshakeConfig, timeout: 0 };
      expect(() => new Handshake(invalidConfig)).toThrow('Invalid config: timeout must be positive');
    });

    it('should throw error for negative retries', () => {
      const invalidConfig = { ...handshakeConfig, retries: -1 };
      expect(() => new Handshake(invalidConfig)).toThrow('Invalid config: retries must be non-negative');
    });

    it('should allow zero retries', () => {
      const validConfig = { ...handshakeConfig, retries: 0 };
      expect(() => new Handshake(validConfig)).not.toThrow();
    });

    it('should allow optional timeout and retries', () => {
      const minimalConfig = {
        deviceId: 'device-001',
        deviceName: 'IoT Device',
        protocolVersion: '1.0',
      };
      expect(() => new Handshake(minimalConfig)).not.toThrow();
    });
  });

  describe('Session ID Generation', () => {
    it('should generate unique session IDs', () => {
      const handshake1 = new Handshake(handshakeConfig);
      const handshake2 = new Handshake(handshakeConfig);

      expect(handshake1.getSessionId()).not.toBe(handshake2.getSessionId());
    });

    it('should generate session ID with correct format', () => {
      const handshake = new Handshake(handshakeConfig);
      const sessionId = handshake.getSessionId();

      expect(sessionId).toMatch(/^session_\d+_[a-z0-9]+$/);
    });

    it('should generate session IDs with timestamps', () => {
      const beforeTime = Date.now();
      const handshake = new Handshake(handshakeConfig);
      const afterTime = Date.now();

      const sessionId = handshake.getSessionId();
      const timestampPart = sessionId.split('_')[1];
      const timestamp = parseInt(timestampPart, 10);

      expect(timestamp).toBeGreaterThanOrEqual(beforeTime);
      expect(timestamp).toBeLessThanOrEqual(afterTime + 1000); // Allow 1s margin
    });

    it('should return the same session ID on multiple calls', () => {
      const handshake = new Handshake(handshakeConfig);
      const sessionId1 = handshake.getSessionId();
      const sessionId2 = handshake.getSessionId();

      expect(sessionId1).toBe(sessionId2);
    });
  });

  describe('Message Building', () => {
    let handshake: Handshake;

    beforeEach(() => {
      handshake = new Handshake(handshakeConfig);
    });

    it('should build message with correct structure', () => {
      const message = handshake.buildMessage('1.0.0');

      expect(message).toHaveProperty('type', 'HANDSHAKE');
      expect(message).toHaveProperty('sessionId');
      expect(message).toHaveProperty('timestamp');
      expect(message).toHaveProperty('deviceId', 'device-001');
      expect(message).toHaveProperty('deviceName', 'IoT Device');
      expect(message).toHaveProperty('protocolVersion', '1.0');
      expect(message).toHaveProperty('clientVersion', '1.0.0');
    });

    it('should include device config in message', () => {
      const message = handshake.buildMessage('1.0.0');

      expect(message.deviceId).toBe(handshakeConfig.deviceId);
      expect(message.deviceName).toBe(handshakeConfig.deviceName);
      expect(message.protocolVersion).toBe(handshakeConfig.protocolVersion);
    });

    it('should include valid session ID in message', () => {
      const message = handshake.buildMessage('1.0.0');

      expect(message.sessionId).toBe(handshake.getSessionId());
    });

    it('should include current timestamp in message', () => {
      const beforeTime = Date.now();
      const message = handshake.buildMessage('1.0.0');
      const afterTime = Date.now();

      expect(message.timestamp).toBeGreaterThanOrEqual(beforeTime);
      expect(message.timestamp).toBeLessThanOrEqual(afterTime + 100);
    });

    it('should include metadata when provided', () => {
      const metadata = { location: 'room-1', status: 'active' };
      const message = handshake.buildMessage('1.0.0', metadata);

      expect(message.metadata).toEqual(metadata);
    });

    it('should exclude metadata when not provided', () => {
      const message = handshake.buildMessage('1.0.0');

      expect(message.metadata).toBeUndefined();
    });

    it('should throw error for invalid clientVersion', () => {
      expect(() => handshake.buildMessage('')).toThrow('Invalid clientVersion');
      expect(() => handshake.buildMessage(null as any)).toThrow('Invalid clientVersion');
    });

    it('should use default clientVersion if not specified', () => {
      const message = handshake.buildMessage();

      expect(message.clientVersion).toBe('1.0.0');
    });
  });

  describe('Config Updates', () => {
    let handshake: Handshake;

    beforeEach(() => {
      handshake = new Handshake(handshakeConfig);
    });

    it('should update valid config properties', () => {
      handshake.updateConfig({ deviceName: 'Updated Device' });
      const config = handshake.getConfig();

      expect(config.deviceName).toBe('Updated Device');
      expect(config.deviceId).toBe('device-001');
    });

    it('should update timeout config', () => {
      handshake.updateConfig({ timeout: 10000 });
      const config = handshake.getConfig();

      expect(config.timeout).toBe(10000);
    });

    it('should validate updated config', () => {
      expect(() => {
        handshake.updateConfig({ timeout: -1 });
      }).toThrow('Invalid config: timeout must be positive');
    });

    it('should not apply invalid update', () => {
      const originalConfig = handshake.getConfig();

      expect(() => {
        handshake.updateConfig({ deviceId: '' });
      }).toThrow();

      expect(handshake.getConfig()).toEqual(originalConfig);
    });

    it('should allow partial updates', () => {
      handshake.updateConfig({ retries: 5 });
      const config = handshake.getConfig();

      expect(config.retries).toBe(5);
      expect(config.deviceId).toBe('device-001');
      expect(config.deviceName).toBe('IoT Device');
    });

    it('should return copy of config', () => {
      const config1 = handshake.getConfig();
      const config2 = handshake.getConfig();

      expect(config1).toEqual(config2);
      expect(config1).not.toBe(config2);
    });
  });

  describe('Message Serialization', () => {
    let handshake: Handshake;

    beforeEach(() => {
      handshake = new Handshake(handshakeConfig);
    });

    it('should serialize message to valid JSON', () => {
      const json = handshake.toJSON();

      expect(() => JSON.parse(json)).not.toThrow();
    });

    it('should include all required fields in JSON', () => {
      const json = handshake.toJSON();
      const parsed = JSON.parse(json);

      expect(parsed).toHaveProperty('type', 'HANDSHAKE');
      expect(parsed).toHaveProperty('sessionId');
      expect(parsed).toHaveProperty('timestamp');
      expect(parsed).toHaveProperty('deviceId');
      expect(parsed).toHaveProperty('deviceName');
      expect(parsed).toHaveProperty('protocolVersion');
      expect(parsed).toHaveProperty('clientVersion');
    });

    it('should parse serialized message correctly', () => {
      const json = handshake.toJSON();
      const parsed = JSON.parse(json) as HandshakeMessage;

      expect(parsed.deviceId).toBe('device-001');
      expect(parsed.deviceName).toBe('IoT Device');
      expect(parsed.protocolVersion).toBe('1.0');
      expect(parsed.type).toBe('HANDSHAKE');
    });

    it('should handle metadata in serialization', () => {
      const metadata = { region: 'us-east-1', tier: 'premium' };
      const message = handshake.buildMessage('1.0.0', metadata);
      const json = JSON.stringify(message);
      const parsed = JSON.parse(json);

      expect(parsed.metadata).toEqual(metadata);
    });
  });

  describe('Edge Cases', () => {
    it('should handle very long device names', () => {
      const longName = 'a'.repeat(1000);
      const config = { ...handshakeConfig, deviceName: longName };

      expect(() => new Handshake(config)).not.toThrow();
      const handshake = new Handshake(config);
      const message = handshake.buildMessage();

      expect(message.deviceName).toBe(longName);
    });

    it('should handle special characters in device ID', () => {
      const specialId = 'device-001_@#$%^&*()[]{}';
      const config = { ...handshakeConfig, deviceId: specialId };

      expect(() => new Handshake(config)).not.toThrow();
      const handshake = new Handshake(config);
      const message = handshake.buildMessage();

      expect(message.deviceId).toBe(specialId);
    });

    it('should handle large timeout values', () => {
      const config = { ...handshakeConfig, timeout: Number.MAX_SAFE_INTEGER };

      expect(() => new Handshake(config)).not.toThrow();
    });

    it('should handle large retry counts', () => {
      const config = { ...handshakeConfig, retries: 1000 };

      expect(() => new Handshake(config)).not.toThrow();
    });
  });
});
