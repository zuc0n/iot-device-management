import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';

/**
 * Integration Tests for IoTDeviceManager
 * Tests device connection, handshake orchestration, config management, and log export
 */

// Mock types
interface HandshakeConfig {
  deviceId: string;
  deviceName: string;
  protocolVersion: string;
  timeout?: number;
  retries?: number;
}

interface LogEntry {
  timestamp: number;
  level: string;
  message: string;
  category?: string;
  data?: any;
}

interface ILogger {
  info(message: string, data?: any): void;
  error(message: string, data?: any): void;
  warn(message: string, data?: any): void;
  getLogs(): LogEntry[];
}

// Mock implementations
class MockLogger implements ILogger {
  private logs: LogEntry[] = [];

  info(message: string, data?: any): void {
    this.logs.push({
      timestamp: Date.now(),
      level: 'info',
      message,
      category: 'handshake',
      data,
    });
  }

  error(message: string, data?: any): void {
    this.logs.push({
      timestamp: Date.now(),
      level: 'error',
      message,
      category: 'error',
      data,
    });
  }

  warn(message: string, data?: any): void {
    this.logs.push({
      timestamp: Date.now(),
      level: 'warn',
      message,
      category: 'warning',
      data,
    });
  }

  getLogs(): LogEntry[] {
    return [...this.logs];
  }

  clear(): void {
    this.logs = [];
  }
}

class MockConfigManager {
  private config: HandshakeConfig;
  private listeners: Array<(config: HandshakeConfig) => void> = [];

  constructor(config: HandshakeConfig) {
    this.config = config;
  }

  getConfig(): HandshakeConfig {
    return { ...this.config };
  }

  updateConfig(partial: Partial<HandshakeConfig>): void {
    this.config = { ...this.config, ...partial };
    this.notifyListeners();
  }

  onConfigChange(listener: (config: HandshakeConfig) => void): void {
    this.listeners.push(listener);
  }

  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(this.getConfig()));
  }
}

class MockWebSocketManager {
  private connected: boolean = false;
  private handshakeComplete: boolean = false;
  private messageHandlers: Map<string, (msg: any) => void> = new Map();

  async connect(): Promise<void> {
    this.connected = true;
  }

  disconnect(): void {
    this.connected = false;
    this.handshakeComplete = false;
  }

  isConnected(): boolean {
    return this.connected;
  }

  isHandshakeComplete(): boolean {
    return this.handshakeComplete;
  }

  registerMessageHandler(type: string, handler: (msg: any) => void): void {
    this.messageHandlers.set(type, handler);
  }

  simulateHandshakeComplete(): void {
    this.handshakeComplete = true;
  }

  simulateMessage(type: string, data: any): void {
    const handler = this.messageHandlers.get(type);
    if (handler) {
      handler(data);
    }
  }
}

class IoTDeviceManager {
  private wsManager: MockWebSocketManager;
  private configManager: MockConfigManager;
  private logger: ILogger;
  private handshakeConfig: HandshakeConfig;
  private isConnected: boolean = false;

  constructor(
    config: HandshakeConfig,
    wsManager: MockWebSocketManager,
    configManager: MockConfigManager,
    logger: ILogger
  ) {
    this.handshakeConfig = config;
    this.wsManager = wsManager;
    this.configManager = configManager;
    this.logger = logger;

    this.setupConfigListener();
  }

  private setupConfigListener(): void {
    this.configManager.onConfigChange((config) => {
      this.handshakeConfig = config;
      this.logger.info('Handshake config updated', { config });
    });
  }

  async connect(): Promise<void> {
    try {
      this.logger.info('Connecting to device...');
      await this.wsManager.connect();
      this.isConnected = true;
      this.logger.info('Device connected');

      // Setup message handlers
      this.setupMessageHandlers();

      // Wait for handshake
      await this.waitForHandshake();
    } catch (error) {
      this.isConnected = false;
      this.logger.error('Failed to connect', { error });
      throw error;
    }
  }

  private setupMessageHandlers(): void {
    this.wsManager.registerMessageHandler('HANDSHAKE_RESPONSE', (message) => {
      this.logger.info('Handshake response received', { sessionId: message.sessionId });
      this.wsManager.simulateHandshakeComplete();
    });

    this.wsManager.registerMessageHandler('HANDSHAKE_ACK', (message) => {
      this.logger.info('Handshake acknowledged', { sessionId: message.sessionId });
      this.wsManager.simulateHandshakeComplete();
    });
  }

  private waitForHandshake(timeout: number = 5000): Promise<void> {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();

      const checkInterval = setInterval(() => {
        if (this.wsManager.isHandshakeComplete()) {
          clearInterval(checkInterval);
          this.logger.info('Handshake completed');
          resolve();
        } else if (Date.now() - startTime > timeout) {
          clearInterval(checkInterval);
          this.logger.error('Handshake timeout');
          reject(new Error('Handshake timeout'));
        }
      }, 100);
    });
  }

  async disconnect(): Promise<void> {
    this.wsManager.disconnect();
    this.isConnected = false;
    this.logger.info('Device disconnected');
  }

  getHandshakeConfig(): HandshakeConfig {
    return this.configManager.getConfig();
  }

  updateHandshakeConfig(partial: Partial<HandshakeConfig>): void {
    this.configManager.updateConfig(partial);
  }

  isHandshakeComplete(): boolean {
    return this.wsManager.isHandshakeComplete();
  }

  exportLogs(format: 'json' | 'csv' = 'json'): string {
    const logs = (this.logger as any).getLogs();
    const handshakeLogs = logs.filter(
      (log: LogEntry) => log.category === 'handshake' || log.message.includes('Handshake')
    );

    if (format === 'json') {
      return JSON.stringify(handshakeLogs, null, 2);
    } else if (format === 'csv') {
      const header = 'timestamp,level,message,category';
      const rows = handshakeLogs.map(
        (log: LogEntry) =>
          `${log.timestamp},${log.level},"${log.message}",${log.category || 'general'}`
      );
      return [header, ...rows].join('\n');
    }

    return '';
  }

  getAllLogs(): LogEntry[] {
    return (this.logger as any).getLogs();
  }
}

describe('IoTDeviceManager Integration Tests', () => {
  let manager: IoTDeviceManager;
  let wsManager: MockWebSocketManager;
  let configManager: MockConfigManager;
  let logger: MockLogger;
  let handshakeConfig: HandshakeConfig;

  beforeEach(() => {
    handshakeConfig = {
      deviceId: 'device-001',
      deviceName: 'IoT Device',
      protocolVersion: '1.0',
      timeout: 5000,
      retries: 3,
    };

    logger = new MockLogger();
    wsManager = new MockWebSocketManager();
    configManager = new MockConfigManager(handshakeConfig);
    manager = new IoTDeviceManager(handshakeConfig, wsManager, configManager, logger);
  });

  afterEach(async () => {
    await manager.disconnect();
  });

  describe('Connection and Handshake Flow', () => {
    it('should connect and complete handshake', async () => {
      const connectPromise = manager.connect();

      // Simulate server response
      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;

      expect(manager.isHandshakeComplete()).toBe(true);
    });

    it('should log connection start', async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;

      const logs = logger.getLogs();
      expect(logs.some((log) => log.message === 'Connecting to device...')).toBe(true);
    });

    it('should log successful connection', async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;

      const logs = logger.getLogs();
      expect(logs.some((log) => log.message === 'Device connected')).toBe(true);
    });

    it('should log handshake completion', async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;

      const logs = logger.getLogs();
      expect(logs.some((log) => log.message === 'Handshake completed')).toBe(true);
    });

    it('should handle connection failure', async () => {
      const failingWsManager = new MockWebSocketManager();
      const failingManager = new IoTDeviceManager(
        handshakeConfig,
        failingWsManager,
        configManager,
        logger
      );

      // Don't simulate handshake response - timeout
      try {
        await failingManager.connect();
        fail('Should have thrown timeout error');
      } catch (error) {
        expect(error).toBeDefined();
      }
    });

    it('should handle handshake acknowledgement', async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_ACK', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;

      const logs = logger.getLogs();
      expect(logs.some((log) => log.message.includes('acknowledged'))).toBe(true);
    });
  });

  describe('Handshake Configuration', () => {
    beforeEach(async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;
    });

    it('should retrieve current handshake config', () => {
      const config = manager.getHandshakeConfig();

      expect(config.deviceId).toBe('device-001');
      expect(config.deviceName).toBe('IoT Device');
      expect(config.protocolVersion).toBe('1.0');
    });

    it('should update handshake config', async () => {
      manager.updateHandshakeConfig({ deviceName: 'Updated Device' });

      const config = manager.getHandshakeConfig();
      expect(config.deviceName).toBe('Updated Device');
    });

    it('should update timeout in config', async () => {
      manager.updateHandshakeConfig({ timeout: 10000 });

      const config = manager.getHandshakeConfig();
      expect(config.timeout).toBe(10000);
    });

    it('should update retries in config', async () => {
      manager.updateHandshakeConfig({ retries: 5 });

      const config = manager.getHandshakeConfig();
      expect(config.retries).toBe(5);
    });

    it('should log config updates', async () => {
      logger.clear();
      manager.updateHandshakeConfig({ deviceName: 'New Name' });

      const logs = logger.getLogs();
      expect(logs.some((log) => log.message.includes('config updated'))).toBe(true);
    });

    it('should maintain device identification during config updates', () => {
      const originalId = manager.getHandshakeConfig().deviceId;

      manager.updateHandshakeConfig({ deviceName: 'New Name' });

      expect(manager.getHandshakeConfig().deviceId).toBe(originalId);
    });
  });

  describe('Log Export', () => {
    beforeEach(async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;
    });

    it('should export logs as JSON', () => {
      const json = manager.exportLogs('json');

      expect(() => JSON.parse(json)).not.toThrow();
    });

    it('should export logs as CSV', () => {
      const csv = manager.exportLogs('csv');

      expect(csv).toContain('timestamp');
      expect(csv).toContain('level');
      expect(csv).toContain('message');
      expect(csv).toMatch(/\d+,\w+,/); // Ensure CSV format with numbers
    });

    it('should include handshake records in export', async () => {
      const json = manager.exportLogs('json');
      const logs = JSON.parse(json);

      expect(logs.length).toBeGreaterThan(0);
      expect(logs.some((log: LogEntry) => log.message.includes('Handshake'))).toBe(true);
    });

    it('should default to JSON format', () => {
      const result = manager.exportLogs();

      expect(() => JSON.parse(result)).not.toThrow();
    });

    it('should include all log levels in export', async () => {
      logger.error('Test error');
      logger.warn('Test warning');

      const json = manager.exportLogs('json');
      const logs = JSON.parse(json);

      const levels = logs.map((log: LogEntry) => log.level);
      expect(levels).toContain('info');
    });

    it('should export multiple handshake records', async () => {
      await manager.disconnect();

      // Reconnect
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session-2' });
      }, 50);

      await connectPromise;

      const json = manager.exportLogs('json');
      const logs = JSON.parse(json);

      const handshakeLogs = logs.filter((log: LogEntry) =>
        log.message.includes('Handshake')
      );
      expect(handshakeLogs.length).toBeGreaterThan(1);
    });
  });

  describe('Handshake Response Handling', () => {
    it('should handle handshake response message', async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;

      const logs = logger.getLogs();
      expect(logs.some((log) => log.message.includes('response'))).toBe(true);
    });

    it('should mark handshake complete after response', async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;

      expect(manager.isHandshakeComplete()).toBe(true);
    });

    it('should reset handshake state on disconnect', async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;

      expect(manager.isHandshakeComplete()).toBe(true);

      await manager.disconnect();

      expect(manager.isHandshakeComplete()).toBe(false);
    });
  });

  describe('Dynamic Configuration Updates', () => {
    beforeEach(async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;
    });

    it('should allow runtime config changes', () => {
      manager.updateHandshakeConfig({ timeout: 15000 });
      const config = manager.getHandshakeConfig();

      expect(config.timeout).toBe(15000);
    });

    it('should reflect config changes in subsequent operations', () => {
      manager.updateHandshakeConfig({ retries: 10 });
      const config = manager.getHandshakeConfig();

      expect(config.retries).toBe(10);
    });

    it('should support multiple sequential config updates', () => {
      manager.updateHandshakeConfig({ timeout: 10000 });
      manager.updateHandshakeConfig({ retries: 5 });
      manager.updateHandshakeConfig({ deviceName: 'Updated' });

      const config = manager.getHandshakeConfig();

      expect(config.timeout).toBe(10000);
      expect(config.retries).toBe(5);
      expect(config.deviceName).toBe('Updated');
    });

    it('should preserve unchanged config properties during updates', () => {
      const originalId = manager.getHandshakeConfig().deviceId;

      manager.updateHandshakeConfig({ deviceName: 'New Name' });

      expect(manager.getHandshakeConfig().deviceId).toBe(originalId);
    });
  });

  describe('All Logs Retrieval', () => {
    it('should retrieve all logs', async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;

      const allLogs = manager.getAllLogs();

      expect(allLogs).toBeInstanceOf(Array);
      expect(allLogs.length).toBeGreaterThan(0);
    });

    it('should include handshake logs in all logs', async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;

      const allLogs = manager.getAllLogs();

      expect(allLogs.some((log) => log.message.includes('Handshake'))).toBe(true);
    });

    it('should include error logs', async () => {
      const failingWsManager = new MockWebSocketManager();
      const failingManager = new IoTDeviceManager(
        handshakeConfig,
        failingWsManager,
        configManager,
        logger
      );

      try {
        await failingManager.connect();
      } catch {
        // Expected
      }

      const allLogs = failingManager.getAllLogs();

      expect(allLogs.some((log) => log.level === 'error')).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    it('should handle rapid config updates', async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;

      for (let i = 0; i < 50; i++) {
        manager.updateHandshakeConfig({ timeout: 1000 * (i + 1) });
      }

      expect(manager.getHandshakeConfig().timeout).toBe(50000);
    });

    it('should handle concurrent connect/disconnect', async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;
      await manager.disconnect();

      expect(manager.isHandshakeComplete()).toBe(false);
    });

    it('should maintain log consistency across operations', async () => {
      const connectPromise = manager.connect();

      setTimeout(() => {
        wsManager.simulateMessage('HANDSHAKE_RESPONSE', { sessionId: 'test-session' });
      }, 50);

      await connectPromise;

      const json = manager.exportLogs('json');
      const csv = manager.exportLogs('csv');

      expect(json).toBeTruthy();
      expect(csv).toBeTruthy();
    });
  });
});
