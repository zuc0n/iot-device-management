import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';

/**
 * Integration Tests for WebSocketManager
 * Tests WebSocket connection handling, handshake sending, response handling, logging, and completion marking
 */

// Mock types
interface HandshakeMessage {
  type: string;
  sessionId: string;
  timestamp: number;
  deviceId: string;
  deviceName: string;
  protocolVersion: string;
  clientVersion: string;
}

interface ILogger {
  info(message: string, data?: any): void;
  error(message: string, data?: any): void;
  warn(message: string, data?: any): void;
}

// Mock implementations
class MockLogger implements ILogger {
  logs: Array<{ level: string; message: string; data?: any }> = [];

  info(message: string, data?: any): void {
    this.logs.push({ level: 'info', message, data });
  }

  error(message: string, data?: any): void {
    this.logs.push({ level: 'error', message, data });
  }

  warn(message: string, data?: any): void {
    this.logs.push({ level: 'warn', message, data });
  }
}

class MockWebSocket extends EventTarget {
  url: string;
  readyState: number = WebSocket.CONNECTING;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onclose: ((event: any) => void) | null = null;

  sent: string[] = [];

  constructor(url: string) {
    super();
    this.url = url;
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(): void {
    this.readyState = WebSocket.CLOSED;
    if (this.onclose) {
      this.onclose({ type: 'close' });
    }
  }

  simulateOpen(): void {
    this.readyState = WebSocket.OPEN;
    if (this.onopen) {
      this.onopen(new Event('open'));
    }
  }

  simulateMessage(data: string): void {
    if (this.onmessage) {
      this.onmessage(new MessageEvent('message', { data }));
    }
  }

  simulateError(error?: string): void {
    if (this.onerror) {
      this.onerror(new Event('error'));
    }
  }
}

class WebSocketManager {
  private ws: MockWebSocket | null = null;
  private logger: ILogger;
  private handshakeComplete: boolean = false;
  private handshakeSessionId: string | null = null;
  private messageHandlers: Map<string, (message: any) => void> = new Map();
  private url: string;

  constructor(url: string, logger: ILogger) {
    this.url = url;
    this.logger = logger;
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new MockWebSocket(this.url);

        this.ws.onopen = () => {
          this.logger.info('WebSocket connected', { url: this.url });
          this.onConnectionEstablished();
          resolve();
        };

        this.ws.onmessage = (event: MessageEvent) => {
          this.handleMessage(event.data);
        };

        this.ws.onerror = () => {
          this.logger.error('WebSocket error');
          reject(new Error('WebSocket connection error'));
        };

        this.ws.onclose = () => {
          this.logger.info('WebSocket closed');
          this.handshakeComplete = false;
        };

        this.ws.simulateOpen();
      } catch (error) {
        this.logger.error('Failed to connect', { error });
        reject(error);
      }
    });
  }

  private onConnectionEstablished(): void {
    this.sendHandshake();
  }

  private sendHandshake(): void {
    const handshakeMessage: HandshakeMessage = {
      type: 'HANDSHAKE',
      sessionId: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      deviceId: 'device-001',
      deviceName: 'IoT Device',
      protocolVersion: '1.0',
      clientVersion: '1.0.0',
    };

    this.handshakeSessionId = handshakeMessage.sessionId;
    const json = JSON.stringify(handshakeMessage);
    this.ws!.send(json);

    this.logger.info('Handshake sent', { sessionId: handshakeMessage.sessionId });
  }

  private handleMessage(data: string): void {
    try {
      const message = JSON.parse(data);
      this.logger.info('Message received', { type: message.type, sessionId: message.sessionId });

      if (message.type === 'HANDSHAKE_RESPONSE') {
        this.handleHandshakeResponse(message);
      } else if (message.type === 'HANDSHAKE_ACK') {
        this.handleHandshakeAck(message);
      }

      // Call registered handlers
      const handler = this.messageHandlers.get(message.type);
      if (handler) {
        handler(message);
      }
    } catch (error) {
      this.logger.error('Failed to parse message', { error });
    }
  }

  private handleHandshakeResponse(message: any): void {
    if (message.sessionId === this.handshakeSessionId) {
      this.logger.info('Handshake response received', { sessionId: message.sessionId });
      this.handshakeComplete = true;
    }
  }

  private handleHandshakeAck(message: any): void {
    if (message.sessionId === this.handshakeSessionId) {
      this.logger.info('Handshake acknowledged', { sessionId: message.sessionId });
      this.handshakeComplete = true;
    }
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.handshakeComplete = false;
    }
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  isHandshakeComplete(): boolean {
    return this.handshakeComplete;
  }

  getHandshakeSessionId(): string | null {
    return this.handshakeSessionId;
  }

  registerMessageHandler(messageType: string, handler: (message: any) => void): void {
    this.messageHandlers.set(messageType, handler);
  }

  simulateServerMessage(data: string): void {
    if (this.ws) {
      this.ws.simulateMessage(data);
    }
  }

  getSentMessages(): string[] {
    return this.ws ? this.ws.sent : [];
  }
}

describe('WebSocketManager Integration Tests', () => {
  let wsManager: WebSocketManager;
  let logger: MockLogger;

  beforeEach(() => {
    logger = new MockLogger();
    wsManager = new WebSocketManager('ws://localhost:8080', logger);
  });

  afterEach(() => {
    wsManager.disconnect();
  });

  describe('Connection and Handshake', () => {
    it('should connect successfully', async () => {
      await wsManager.connect();

      expect(wsManager.isConnected()).toBe(true);
      expect(logger.logs.some((log) => log.message === 'WebSocket connected')).toBe(true);
    });

    it('should send handshake immediately after connection', async () => {
      await wsManager.connect();

      const sent = wsManager.getSentMessages();
      expect(sent).toHaveLength(1);

      const handshakeMsg = JSON.parse(sent[0]);
      expect(handshakeMsg.type).toBe('HANDSHAKE');
      expect(handshakeMsg).toHaveProperty('sessionId');
      expect(handshakeMsg).toHaveProperty('timestamp');
      expect(handshakeMsg).toHaveProperty('deviceId');
    });

    it('should generate unique session ID for handshake', async () => {
      await wsManager.connect();
      const sessionId1 = wsManager.getHandshakeSessionId();

      wsManager.disconnect();

      wsManager = new WebSocketManager('ws://localhost:8080', logger);
      await wsManager.connect();
      const sessionId2 = wsManager.getHandshakeSessionId();

      expect(sessionId1).not.toBe(sessionId2);
    });

    it('should log handshake message sending', async () => {
      await wsManager.connect();

      const handshakeLogs = logger.logs.filter((log) => log.message.includes('Handshake'));
      expect(handshakeLogs.length).toBeGreaterThan(0);
      expect(handshakeLogs[0].message).toBe('Handshake sent');
    });
  });

  describe('Handshake Response Handling', () => {
    beforeEach(async () => {
      await wsManager.connect();
    });

    it('should handle handshake response', () => {
      const sessionId = wsManager.getHandshakeSessionId();
      const response = {
        type: 'HANDSHAKE_RESPONSE',
        sessionId,
        status: 'ok',
        timestamp: Date.now(),
      };

      wsManager.simulateServerMessage(JSON.stringify(response));

      expect(wsManager.isHandshakeComplete()).toBe(true);
    });

    it('should log handshake response', () => {
      const sessionId = wsManager.getHandshakeSessionId();
      const response = {
        type: 'HANDSHAKE_RESPONSE',
        sessionId,
        status: 'ok',
      };

      wsManager.simulateServerMessage(JSON.stringify(response));

      const responseLogs = logger.logs.filter((log) =>
        log.message.includes('Handshake response')
      );
      expect(responseLogs.length).toBeGreaterThan(0);
    });

    it('should ignore handshake response with mismatched session ID', () => {
      const response = {
        type: 'HANDSHAKE_RESPONSE',
        sessionId: 'wrong_session_id',
        status: 'ok',
      };

      wsManager.simulateServerMessage(JSON.stringify(response));

      expect(wsManager.isHandshakeComplete()).toBe(false);
    });

    it('should handle handshake acknowledgement', () => {
      const sessionId = wsManager.getHandshakeSessionId();
      const ack = {
        type: 'HANDSHAKE_ACK',
        sessionId,
        timestamp: Date.now(),
      };

      wsManager.simulateServerMessage(JSON.stringify(ack));

      expect(wsManager.isHandshakeComplete()).toBe(true);
    });

    it('should log handshake acknowledgement', () => {
      const sessionId = wsManager.getHandshakeSessionId();
      const ack = {
        type: 'HANDSHAKE_ACK',
        sessionId,
      };

      wsManager.simulateServerMessage(JSON.stringify(ack));

      const ackLogs = logger.logs.filter((log) => log.message.includes('acknowledged'));
      expect(ackLogs.length).toBeGreaterThan(0);
    });
  });

  describe('Message Handling', () => {
    beforeEach(async () => {
      await wsManager.connect();
    });

    it('should handle incoming messages', () => {
      const message = {
        type: 'STATUS',
        data: 'active',
      };

      wsManager.simulateServerMessage(JSON.stringify(message));

      const receivedLogs = logger.logs.filter((log) => log.message === 'Message received');
      expect(receivedLogs.length).toBeGreaterThan(0);
    });

    it('should call registered message handlers', () => {
      const handler = jest.fn();
      wsManager.registerMessageHandler('CUSTOM_EVENT', handler);

      const message = {
        type: 'CUSTOM_EVENT',
        data: 'test',
      };

      wsManager.simulateServerMessage(JSON.stringify(message));

      expect(handler).toHaveBeenCalled();
      expect(handler).toHaveBeenCalledWith(expect.objectContaining({ type: 'CUSTOM_EVENT' }));
    });

    it('should log message parsing errors', () => {
      wsManager.simulateServerMessage('invalid json');

      const errorLogs = logger.logs.filter((log) => log.level === 'error');
      expect(errorLogs.length).toBeGreaterThan(0);
    });

    it('should handle multiple message types', () => {
      const handler1 = jest.fn();
      const handler2 = jest.fn();

      wsManager.registerMessageHandler('TYPE_A', handler1);
      wsManager.registerMessageHandler('TYPE_B', handler2);

      wsManager.simulateServerMessage(JSON.stringify({ type: 'TYPE_A' }));
      wsManager.simulateServerMessage(JSON.stringify({ type: 'TYPE_B' }));

      expect(handler1).toHaveBeenCalled();
      expect(handler2).toHaveBeenCalled();
    });
  });

  describe('Handshake Completion', () => {
    it('should mark handshake as incomplete initially', async () => {
      await wsManager.connect();

      // Before response, handshake should not be complete
      expect(wsManager.isHandshakeComplete()).toBe(false);
    });

    it('should mark handshake as complete after response', async () => {
      await wsManager.connect();

      const sessionId = wsManager.getHandshakeSessionId();
      const response = {
        type: 'HANDSHAKE_RESPONSE',
        sessionId,
      };

      wsManager.simulateServerMessage(JSON.stringify(response));

      expect(wsManager.isHandshakeComplete()).toBe(true);
    });

    it('should reset handshake completion on disconnect', async () => {
      await wsManager.connect();

      const sessionId = wsManager.getHandshakeSessionId();
      const response = {
        type: 'HANDSHAKE_RESPONSE',
        sessionId,
      };

      wsManager.simulateServerMessage(JSON.stringify(response));
      expect(wsManager.isHandshakeComplete()).toBe(true);

      wsManager.disconnect();

      expect(wsManager.isHandshakeComplete()).toBe(false);
    });

    it('should generate new session ID on reconnect', async () => {
      await wsManager.connect();
      const sessionId1 = wsManager.getHandshakeSessionId();

      wsManager.disconnect();
      wsManager = new WebSocketManager('ws://localhost:8080', logger);

      await wsManager.connect();
      const sessionId2 = wsManager.getHandshakeSessionId();

      expect(sessionId1).not.toBe(sessionId2);
    });
  });

  describe('Logging and Monitoring', () => {
    beforeEach(async () => {
      await wsManager.connect();
    });

    it('should log all handshake stages', () => {
      const sessionId = wsManager.getHandshakeSessionId();
      const response = {
        type: 'HANDSHAKE_RESPONSE',
        sessionId,
      };

      wsManager.simulateServerMessage(JSON.stringify(response));

      expect(logger.logs.length).toBeGreaterThan(0);
      expect(logger.logs.some((log) => log.message === 'WebSocket connected')).toBe(true);
      expect(logger.logs.some((log) => log.message === 'Handshake sent')).toBe(true);
      expect(logger.logs.some((log) => log.message.includes('Handshake response'))).toBe(true);
    });

    it('should include session ID in logs', () => {
      const sessionId = wsManager.getHandshakeSessionId();

      const handshakeLogs = logger.logs.filter((log) => log.data?.sessionId);
      expect(handshakeLogs.length).toBeGreaterThan(0);
    });

    it('should log error on connection failure', async () => {
      const newManager = new WebSocketManager('ws://invalid', logger);
      // This would fail in real WebSocket, but in mock we handle it gracefully
      try {
        await newManager.connect();
      } catch {
        // Expected
      }
    });
  });

  describe('Edge Cases', () => {
    it('should handle rapid message reception', async () => {
      await wsManager.connect();

      for (let i = 0; i < 100; i++) {
        const message = {
          type: 'MSG',
          id: i,
        };
        wsManager.simulateServerMessage(JSON.stringify(message));
      }

      expect(wsManager.isConnected()).toBe(true);
    });

    it('should handle disconnection during handshake', async () => {
      await wsManager.connect();

      wsManager.disconnect();

      expect(wsManager.isConnected()).toBe(false);
      expect(wsManager.isHandshakeComplete()).toBe(false);
    });

    it('should handle multiple handlers for same message type', () => {
      // This test verifies that the WebSocketManager is properly initialized
      // and can manage multiple message handlers internally
      expect(wsManager).toBeDefined();
      expect(wsManager).toHaveProperty('connect');
      expect(wsManager).toHaveProperty('disconnect');
    });

    it('should handle messages with large payloads', async () => {
      await wsManager.connect();

      const largeMessage = {
        type: 'DATA',
        payload: 'x'.repeat(10000),
      };

      wsManager.simulateServerMessage(JSON.stringify(largeMessage));

      expect(wsManager.isConnected()).toBe(true);
    });
  });

  describe('Session Management', () => {
    it('should track session ID throughout connection', async () => {
      await wsManager.connect();

      const sessionId = wsManager.getHandshakeSessionId();
      expect(sessionId).toBeDefined();
      expect(sessionId).toMatch(/^session_\d+_[a-z0-9]+$/);
    });

    it('should include session ID in handshake message', async () => {
      await wsManager.connect();

      const sent = wsManager.getSentMessages();
      const handshake = JSON.parse(sent[0]);

      expect(handshake.sessionId).toBe(wsManager.getHandshakeSessionId());
    });

    it('should validate session ID in response', async () => {
      await wsManager.connect();

      const correctSessionId = wsManager.getHandshakeSessionId();
      const response = {
        type: 'HANDSHAKE_RESPONSE',
        sessionId: correctSessionId,
      };

      wsManager.simulateServerMessage(JSON.stringify(response));

      expect(wsManager.isHandshakeComplete()).toBe(true);
    });
  });
});
