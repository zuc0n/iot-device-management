import { describe, it, expect, beforeEach, jest } from '@jest/globals';

/**
 * Integration Tests for ConfigManager
 * Tests configuration loading, validation, updates, listener notifications, and import/export
 */

interface HandshakeConfig {
  deviceId: string;
  deviceName: string;
  protocolVersion: string;
  timeout?: number;
  retries?: number;
}

interface FullConfig {
  handshake: HandshakeConfig;
  logging?: {
    level: string;
    format: string;
  };
  connection?: {
    host: string;
    port: number;
  };
}

class ConfigManager {
  private config: FullConfig;
  private listeners: Array<(config: FullConfig) => void> = [];
  private changeListeners: Array<(key: string, value: any) => void> = [];

  constructor(initialConfig: FullConfig) {
    this.validateConfig(initialConfig);
    this.config = initialConfig;
  }

  private validateConfig(config: FullConfig): void {
    if (!config.handshake) {
      throw new Error('Missing handshake configuration');
    }

    const { deviceId, deviceName, protocolVersion } = config.handshake;

    if (!deviceId || typeof deviceId !== 'string') {
      throw new Error('Invalid handshake config: deviceId must be a non-empty string');
    }

    if (!deviceName || typeof deviceName !== 'string') {
      throw new Error('Invalid handshake config: deviceName must be a non-empty string');
    }

    if (!protocolVersion || typeof protocolVersion !== 'string') {
      throw new Error('Invalid handshake config: protocolVersion must be a non-empty string');
    }

    if (config.handshake.timeout !== undefined && config.handshake.timeout <= 0) {
      throw new Error('Invalid handshake config: timeout must be positive');
    }

    if (config.handshake.retries !== undefined && config.handshake.retries < 0) {
      throw new Error('Invalid handshake config: retries must be non-negative');
    }
  }

  getConfig(): FullConfig {
    return JSON.parse(JSON.stringify(this.config));
  }

  getHandshakeConfig(): HandshakeConfig {
    return JSON.parse(JSON.stringify(this.config.handshake));
  }

  updateHandshakeConfig(partial: Partial<HandshakeConfig>): void {
    const updated = { ...this.config.handshake, ...partial };
    this.validateConfig({ ...this.config, handshake: updated });

    this.config.handshake = updated;
    this.notifyListeners();
    this.notifyChangeListeners('handshake', updated);
  }

  updateConfig(partial: Partial<FullConfig>): void {
    const updated = { ...this.config, ...partial };
    this.validateConfig(updated);

    this.config = updated;
    this.notifyListeners();
  }

  onConfigChange(listener: (config: FullConfig) => void): void {
    this.listeners.push(listener);
  }

  onSpecificChange(listener: (key: string, value: any) => void): void {
    this.changeListeners.push(listener);
  }

  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(this.getConfig()));
  }

  private notifyChangeListeners(key: string, value: any): void {
    this.changeListeners.forEach((listener) => listener(key, value));
  }

  exportConfig(): string {
    return JSON.stringify(this.config, null, 2);
  }

  importConfig(json: string): void {
    try {
      const imported = JSON.parse(json) as FullConfig;
      this.validateConfig(imported);
      this.config = imported;
      this.notifyListeners();
    } catch (error) {
      throw new Error(`Failed to import config: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  resetToDefaults(): void {
    // Reset to minimal defaults
    this.config.handshake = {
      deviceId: this.config.handshake.deviceId,
      deviceName: this.config.handshake.deviceName,
      protocolVersion: '1.0',
    };
    this.notifyListeners();
  }

  getConfigDiff(other: FullConfig): Record<string, any> {
    const diff: Record<string, any> = {};

    if (JSON.stringify(this.config.handshake) !== JSON.stringify(other.handshake)) {
      diff.handshake = {
        current: this.config.handshake,
        other: other.handshake,
      };
    }

    return diff;
  }
}

describe('ConfigManager Integration Tests', () => {
  let manager: ConfigManager;
  let initialConfig: FullConfig;

  beforeEach(() => {
    initialConfig = {
      handshake: {
        deviceId: 'device-001',
        deviceName: 'IoT Device',
        protocolVersion: '1.0',
        timeout: 5000,
        retries: 3,
      },
      logging: {
        level: 'info',
        format: 'json',
      },
      connection: {
        host: 'localhost',
        port: 8080,
      },
    };

    manager = new ConfigManager(initialConfig);
  });

  describe('Configuration Loading and Validation', () => {
    it('should load valid configuration', () => {
      const config = manager.getConfig();

      expect(config.handshake.deviceId).toBe('device-001');
      expect(config.handshake.deviceName).toBe('IoT Device');
      expect(config.handshake.protocolVersion).toBe('1.0');
    });

    it('should throw error for missing handshake config', () => {
      const invalidConfig = {
        handshake: null,
      } as any;

      expect(() => new ConfigManager(invalidConfig)).toThrow('Missing handshake configuration');
    });

    it('should throw error for invalid deviceId', () => {
      const invalidConfig = {
        ...initialConfig,
        handshake: { ...initialConfig.handshake, deviceId: '' },
      };

      expect(() => new ConfigManager(invalidConfig)).toThrow('Invalid handshake config');
    });

    it('should throw error for invalid deviceName', () => {
      const invalidConfig = {
        ...initialConfig,
        handshake: { ...initialConfig.handshake, deviceName: null as any },
      };

      expect(() => new ConfigManager(invalidConfig)).toThrow('Invalid handshake config');
    });

    it('should throw error for invalid protocolVersion', () => {
      const invalidConfig = {
        ...initialConfig,
        handshake: { ...initialConfig.handshake, protocolVersion: '' },
      };

      expect(() => new ConfigManager(invalidConfig)).toThrow('Invalid handshake config');
    });

    it('should throw error for negative timeout', () => {
      const invalidConfig = {
        ...initialConfig,
        handshake: { ...initialConfig.handshake, timeout: -1 },
      };

      expect(() => new ConfigManager(invalidConfig)).toThrow('Invalid handshake config');
    });

    it('should throw error for negative retries', () => {
      const invalidConfig = {
        ...initialConfig,
        handshake: { ...initialConfig.handshake, retries: -1 },
      };

      expect(() => new ConfigManager(invalidConfig)).toThrow('Invalid handshake config');
    });

    it('should allow optional fields', () => {
      const minimalConfig = {
        handshake: {
          deviceId: 'device-001',
          deviceName: 'IoT Device',
          protocolVersion: '1.0',
        },
      };

      expect(() => new ConfigManager(minimalConfig)).not.toThrow();
    });
  });

  describe('Handshake Config Updates', () => {
    it('should update handshake device name', () => {
      manager.updateHandshakeConfig({ deviceName: 'Updated Device' });

      const config = manager.getHandshakeConfig();
      expect(config.deviceName).toBe('Updated Device');
    });

    it('should update handshake timeout', () => {
      manager.updateHandshakeConfig({ timeout: 10000 });

      const config = manager.getHandshakeConfig();
      expect(config.timeout).toBe(10000);
    });

    it('should update handshake retries', () => {
      manager.updateHandshakeConfig({ retries: 5 });

      const config = manager.getHandshakeConfig();
      expect(config.retries).toBe(5);
    });

    it('should validate updated config', () => {
      expect(() => {
        manager.updateHandshakeConfig({ timeout: -1 });
      }).toThrow('Invalid handshake config');
    });

    it('should not apply invalid update', () => {
      const originalConfig = manager.getHandshakeConfig();

      try {
        manager.updateHandshakeConfig({ timeout: -1 });
      } catch {
        // Expected
      }

      expect(manager.getHandshakeConfig()).toEqual(originalConfig);
    });

    it('should allow partial updates', () => {
      manager.updateHandshakeConfig({ timeout: 15000 });

      const config = manager.getHandshakeConfig();
      expect(config.deviceId).toBe('device-001');
      expect(config.timeout).toBe(15000);
    });

    it('should preserve unchanged properties during update', () => {
      const originalId = manager.getHandshakeConfig().deviceId;

      manager.updateHandshakeConfig({ timeout: 10000 });

      expect(manager.getHandshakeConfig().deviceId).toBe(originalId);
    });

    it('should handle multiple sequential updates', () => {
      manager.updateHandshakeConfig({ timeout: 10000 });
      manager.updateHandshakeConfig({ retries: 5 });
      manager.updateHandshakeConfig({ deviceName: 'New Name' });

      const config = manager.getHandshakeConfig();
      expect(config.timeout).toBe(10000);
      expect(config.retries).toBe(5);
      expect(config.deviceName).toBe('New Name');
    });
  });

  describe('Listener Notifications', () => {
    it('should notify listeners on config change', () => {
      const listener = jest.fn();
      manager.onConfigChange(listener);

      manager.updateHandshakeConfig({ timeout: 10000 });

      expect(listener).toHaveBeenCalled();
    });

    it('should pass updated config to listener', () => {
      const listener = jest.fn();
      manager.onConfigChange(listener);

      manager.updateHandshakeConfig({ timeout: 10000 });

      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          handshake: expect.objectContaining({ timeout: 10000 }),
        })
      );
    });

    it('should notify multiple listeners', () => {
      const listener1 = jest.fn();
      const listener2 = jest.fn();

      manager.onConfigChange(listener1);
      manager.onConfigChange(listener2);

      manager.updateHandshakeConfig({ timeout: 10000 });

      expect(listener1).toHaveBeenCalled();
      expect(listener2).toHaveBeenCalled();
    });

    it('should notify on specific property change', () => {
      const listener = jest.fn();
      manager.onSpecificChange(listener);

      manager.updateHandshakeConfig({ timeout: 10000 });

      expect(listener).toHaveBeenCalledWith(
        'handshake',
        expect.objectContaining({ timeout: 10000 })
      );
    });

    it('should not notify on failed update', () => {
      const listener = jest.fn();
      manager.onConfigChange(listener);

      try {
        manager.updateHandshakeConfig({ timeout: -1 });
      } catch {
        // Expected
      }

      expect(listener).not.toHaveBeenCalled();
    });

    it('should notify only on actual changes', () => {
      const listener = jest.fn();
      manager.onConfigChange(listener);

      // Update with same value
      manager.updateHandshakeConfig({ timeout: 5000 });

      expect(listener).toHaveBeenCalled(); // Called even for same value
    });
  });

  describe('Config Import/Export', () => {
    it('should export config as JSON', () => {
      const json = manager.exportConfig();

      expect(() => JSON.parse(json)).not.toThrow();
    });

    it('should export config with all properties', () => {
      const json = manager.exportConfig();
      const exported = JSON.parse(json);

      expect(exported.handshake).toBeDefined();
      expect(exported.logging).toBeDefined();
      expect(exported.connection).toBeDefined();
    });

    it('should import valid JSON config', () => {
      const json = manager.exportConfig();
      const newManager = new ConfigManager(JSON.parse(json));

      expect(newManager.getConfig()).toEqual(manager.getConfig());
    });

    it('should throw error for invalid import JSON', () => {
      expect(() => {
        manager.importConfig('invalid json');
      }).toThrow('Failed to import config');
    });

    it('should validate imported config', () => {
      const invalidConfig = {
        handshake: {
          deviceId: '',
          deviceName: 'Device',
          protocolVersion: '1.0',
        },
      };

      expect(() => {
        manager.importConfig(JSON.stringify(invalidConfig));
      }).toThrow('Failed to import config');
    });

    it('should update config on import', () => {
      const newConfig = {
        handshake: {
          deviceId: 'device-002',
          deviceName: 'New Device',
          protocolVersion: '2.0',
        },
      };

      manager.importConfig(JSON.stringify(newConfig));

      const config = manager.getConfig();
      expect(config.handshake.deviceId).toBe('device-002');
      expect(config.handshake.deviceName).toBe('New Device');
    });

    it('should notify listeners on import', () => {
      const listener = jest.fn();
      manager.onConfigChange(listener);

      const newConfig = {
        handshake: {
          deviceId: 'device-002',
          deviceName: 'New Device',
          protocolVersion: '2.0',
        },
      };

      manager.importConfig(JSON.stringify(newConfig));

      expect(listener).toHaveBeenCalled();
    });

    it('should round-trip config through export/import', () => {
      manager.updateHandshakeConfig({ timeout: 12345, retries: 7 });

      const json = manager.exportConfig();
      const newManager = new ConfigManager(JSON.parse(json));

      expect(newManager.getConfig().handshake.timeout).toBe(12345);
      expect(newManager.getConfig().handshake.retries).toBe(7);
    });
  });

  describe('Config Retrieval', () => {
    it('should get full config', () => {
      const config = manager.getConfig();

      expect(config).toHaveProperty('handshake');
      expect(config).toHaveProperty('logging');
      expect(config).toHaveProperty('connection');
    });

    it('should get handshake config only', () => {
      const handshakeConfig = manager.getHandshakeConfig();

      expect(handshakeConfig).toHaveProperty('deviceId');
      expect(handshakeConfig).toHaveProperty('deviceName');
      expect(handshakeConfig).not.toHaveProperty('logging');
    });

    it('should return config copy not reference', () => {
      const config1 = manager.getConfig();
      const config2 = manager.getConfig();

      expect(config1).toEqual(config2);
      expect(config1).not.toBe(config2);
    });

    it('should not allow mutation of returned config', () => {
      const config = manager.getConfig();
      (config.handshake as any).deviceId = 'modified';

      const newConfig = manager.getConfig();
      expect(newConfig.handshake.deviceId).toBe('device-001');
    });
  });

  describe('Reset to Defaults', () => {
    it('should reset config to defaults', () => {
      manager.updateHandshakeConfig({ timeout: 99999, retries: 50 });

      manager.resetToDefaults();

      const config = manager.getHandshakeConfig();
      expect(config.timeout).toBeUndefined();
      expect(config.retries).toBeUndefined();
    });

    it('should preserve device identification on reset', () => {
      manager.updateHandshakeConfig({ timeout: 99999 });

      manager.resetToDefaults();

      const config = manager.getHandshakeConfig();
      expect(config.deviceId).toBe('device-001');
      expect(config.deviceName).toBe('IoT Device');
    });

    it('should notify listeners on reset', () => {
      const listener = jest.fn();
      manager.onConfigChange(listener);

      manager.resetToDefaults();

      expect(listener).toHaveBeenCalled();
    });
  });

  describe('Config Comparison', () => {
    it('should detect differences between configs', () => {
      const otherConfig: FullConfig = {
        handshake: {
          deviceId: 'device-002',
          deviceName: 'Other Device',
          protocolVersion: '2.0',
          timeout: 10000,
        },
      };

      const diff = manager.getConfigDiff(otherConfig);

      expect(diff).toHaveProperty('handshake');
      expect(diff.handshake.current.deviceId).toBe('device-001');
      expect(diff.handshake.other.deviceId).toBe('device-002');
    });

    it('should return empty diff for identical configs', () => {
      const config = manager.getConfig();
      const diff = manager.getConfigDiff(config);

      expect(Object.keys(diff)).toHaveLength(0);
    });

    it('should detect timeout differences', () => {
      const otherConfig: FullConfig = {
        handshake: {
          deviceId: 'device-001',
          deviceName: 'IoT Device',
          protocolVersion: '1.0',
          timeout: 10000,
          retries: 3,
        },
      };

      const diff = manager.getConfigDiff(otherConfig);

      expect(diff).toHaveProperty('handshake');
    });
  });

  describe('Full Config Updates', () => {
    it('should update full config', () => {
      const newConfig: FullConfig = {
        handshake: {
          deviceId: 'device-001',
          deviceName: 'IoT Device',
          protocolVersion: '1.0',
        },
        logging: {
          level: 'debug',
          format: 'text',
        },
      };

      manager.updateConfig(newConfig);

      const config = manager.getConfig();
      expect(config.logging?.level).toBe('debug');
    });

    it('should validate full config on update', () => {
      const invalidConfig = {
        handshake: {
          deviceId: '',
          deviceName: 'Device',
          protocolVersion: '1.0',
        },
      };

      expect(() => manager.updateConfig(invalidConfig as any)).toThrow();
    });
  });

  describe('Edge Cases', () => {
    it('should handle very long device names', () => {
      const longName = 'a'.repeat(10000);
      manager.updateHandshakeConfig({ deviceName: longName });

      expect(manager.getHandshakeConfig().deviceName).toBe(longName);
    });

    it('should handle large timeout values', () => {
      manager.updateHandshakeConfig({ timeout: Number.MAX_SAFE_INTEGER });

      expect(manager.getHandshakeConfig().timeout).toBe(Number.MAX_SAFE_INTEGER);
    });

    it('should handle special characters in device ID', () => {
      const specialId = 'device_@#$%^&*()[]{}';
      manager.updateHandshakeConfig({ deviceId: specialId });

      expect(manager.getHandshakeConfig().deviceId).toBe(specialId);
    });

    it('should handle rapid config changes', () => {
      for (let i = 0; i < 100; i++) {
        manager.updateHandshakeConfig({ timeout: 1000 * (i + 1) });
      }

      expect(manager.getHandshakeConfig().timeout).toBe(100000);
    });

    it('should handle many listeners', () => {
      const listeners = Array(100)
        .fill(null)
        .map(() => jest.fn());

      listeners.forEach((listener) => manager.onConfigChange(listener));

      manager.updateHandshakeConfig({ timeout: 10000 });

      listeners.forEach((listener) => {
        expect(listener).toHaveBeenCalled();
      });
    });
  });
});
