import { describe, it, expect, beforeEach, jest } from '@jest/globals';

/**
 * Integration Tests for UILogger
 * Tests logging of handshake messages, responses, filtering, and export functionality
 */

interface LogEntry {
  id: string;
  timestamp: number;
  level: 'debug' | 'info' | 'warn' | 'error';
  category: string;
  message: string;
  data?: Record<string, any>;
}

interface LogFilter {
  level?: string;
  category?: string;
  startTime?: number;
  endTime?: number;
}

class UILogger {
  private logs: LogEntry[] = [];
  private maxLogs: number = 10000;
  private logIdCounter: number = 0;
  private listeners: Array<(log: LogEntry) => void> = [];

  constructor(maxLogs: number = 10000) {
    this.maxLogs = maxLogs;
  }

  debug(message: string, category: string = 'general', data?: Record<string, any>): void {
    this.addLog('debug', message, category, data);
  }

  info(message: string, category: string = 'general', data?: Record<string, any>): void {
    this.addLog('info', message, category, data);
  }

  warn(message: string, category: string = 'general', data?: Record<string, any>): void {
    this.addLog('warn', message, category, data);
  }

  error(message: string, category: string = 'general', data?: Record<string, any>): void {
    this.addLog('error', message, category, data);
  }

  private addLog(
    level: 'debug' | 'info' | 'warn' | 'error',
    message: string,
    category: string,
    data?: Record<string, any>
  ): void {
    const log: LogEntry = {
      id: `log_${++this.logIdCounter}`,
      timestamp: Date.now(),
      level,
      category,
      message,
      data,
    };

    this.logs.push(log);

    // Maintain max logs size
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    this.notifyListeners(log);
  }

  private notifyListeners(log: LogEntry): void {
    this.listeners.forEach((listener) => listener(log));
  }

  getLogs(filter?: LogFilter): LogEntry[] {
    let filtered = [...this.logs];

    if (filter?.level) {
      filtered = filtered.filter((log) => log.level === filter.level);
    }

    if (filter?.category) {
      filtered = filtered.filter((log) => log.category === filter.category);
    }

    if (filter?.startTime) {
      filtered = filtered.filter((log) => log.timestamp >= filter.startTime!);
    }

    if (filter?.endTime) {
      filtered = filtered.filter((log) => log.timestamp <= filter.endTime!);
    }

    return filtered;
  }

  getLogsByCategory(category: string): LogEntry[] {
    return this.getLogs({ category });
  }

  getLogsByLevel(level: string): LogEntry[] {
    return this.getLogs({ level: level as any });
  }

  getLogsByTimeRange(startTime: number, endTime: number): LogEntry[] {
    return this.getLogs({ startTime, endTime });
  }

  getHandshakeLogs(): LogEntry[] {
    return this.getLogsByCategory('handshake');
  }

  getAllLogs(): LogEntry[] {
    return [...this.logs];
  }

  clear(): void {
    this.logs = [];
    this.logIdCounter = 0;
  }

  onLogAdded(listener: (log: LogEntry) => void): void {
    this.listeners.push(listener);
  }

  exportAsJSON(filter?: LogFilter): string {
    const logs = this.getLogs(filter);
    return JSON.stringify(logs, null, 2);
  }

  exportAsCSV(filter?: LogFilter): string {
    const logs = this.getLogs(filter);

    if (logs.length === 0) {
      return 'id,timestamp,level,category,message\n';
    }

    const header = 'id,timestamp,level,category,message';
    const rows = logs.map((log) => {
      const message = log.message.replace(/"/g, '""'); // Escape quotes
      return `${log.id},${log.timestamp},${log.level},${log.category},"${message}"`;
    });

    return [header, ...rows].join('\n');
  }

  exportAsHTML(filter?: LogFilter): string {
    const logs = this.getLogs(filter);

    const rows = logs
      .map(
        (log) =>
          `<tr class="log-${log.level}"><td>${log.id}</td><td>${new Date(log.timestamp).toISOString()}</td><td>${log.level}</td><td>${log.category}</td><td>${log.message}</td></tr>`
      )
      .join('\n');

    return `<html><body><table border="1">${rows}</table></body></html>`;
  }

  getLogCount(): number {
    return this.logs.length;
  }

  getStatistics(): Record<string, any> {
    const stats: Record<string, any> = {
      totalLogs: this.logs.length,
      byLevel: {},
      byCategory: {},
    };

    this.logs.forEach((log) => {
      stats.byLevel[log.level] = (stats.byLevel[log.level] || 0) + 1;
      stats.byCategory[log.category] = (stats.byCategory[log.category] || 0) + 1;
    });

    return stats;
  }
}

describe('UILogger Integration Tests', () => {
  let logger: UILogger;

  beforeEach(() => {
    logger = new UILogger();
  });

  describe('Handshake Message Logging', () => {
    it('should log handshake sent message', () => {
      logger.info('Handshake sent', 'handshake', { sessionId: 'session-001' });

      const logs = logger.getHandshakeLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].message).toBe('Handshake sent');
    });

    it('should include session ID in handshake log', () => {
      const sessionId = 'session-001';
      logger.info('Handshake sent', 'handshake', { sessionId });

      const logs = logger.getHandshakeLogs();
      expect(logs[0].data?.sessionId).toBe(sessionId);
    });

    it('should include timestamp in handshake log', () => {
      const beforeTime = Date.now();
      logger.info('Handshake sent', 'handshake', {});
      const afterTime = Date.now();

      const logs = logger.getHandshakeLogs();
      expect(logs[0].timestamp).toBeGreaterThanOrEqual(beforeTime);
      expect(logs[0].timestamp).toBeLessThanOrEqual(afterTime + 100);
    });

    it('should log multiple handshake messages', () => {
      logger.info('Handshake sent', 'handshake', { sessionId: 'session-001' });
      logger.info('Handshake sent', 'handshake', { sessionId: 'session-002' });
      logger.info('Handshake sent', 'handshake', { sessionId: 'session-003' });

      const logs = logger.getHandshakeLogs();
      expect(logs).toHaveLength(3);
    });

    it('should mark handshake messages with correct category', () => {
      logger.info('Handshake sent', 'handshake');

      const logs = logger.getHandshakeLogs();
      expect(logs[0].category).toBe('handshake');
    });
  });

  describe('Handshake Response Logging', () => {
    it('should log handshake response', () => {
      logger.info('Handshake response received', 'handshake', {
        sessionId: 'session-001',
        status: 'ok',
      });

      const logs = logger.getHandshakeLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].message).toContain('response');
    });

    it('should include status in response log', () => {
      logger.info('Handshake response received', 'handshake', {
        sessionId: 'session-001',
        status: 'ok',
      });

      const logs = logger.getHandshakeLogs();
      expect(logs[0].data?.status).toBe('ok');
    });

    it('should log handshake acknowledgement', () => {
      logger.info('Handshake acknowledged', 'handshake', { sessionId: 'session-001' });

      const logs = logger.getHandshakeLogs();
      expect(logs[0].message).toContain('acknowledged');
    });

    it('should log handshake errors', () => {
      logger.error('Handshake failed', 'handshake', {
        reason: 'timeout',
        sessionId: 'session-001',
      });

      const logs = logger.getLogsByLevel('error');
      expect(logs).toHaveLength(1);
      expect(logs[0].data?.reason).toBe('timeout');
    });

    it('should log handshake warnings', () => {
      logger.warn('Handshake retry', 'handshake', { attempt: 2, maxAttempts: 3 });

      const logs = logger.getLogsByLevel('warn');
      expect(logs).toHaveLength(1);
      expect(logs[0].data?.attempt).toBe(2);
    });
  });

  describe('Filtering by Category', () => {
    beforeEach(() => {
      logger.info('Handshake sent', 'handshake');
      logger.info('Connected', 'connection');
      logger.info('Data received', 'data');
      logger.info('Handshake response', 'handshake');
    });

    it('should filter logs by category', () => {
      const handshakeLogs = logger.getLogsByCategory('handshake');

      expect(handshakeLogs).toHaveLength(2);
      handshakeLogs.forEach((log) => {
        expect(log.category).toBe('handshake');
      });
    });

    it('should return empty array for non-existent category', () => {
      const logs = logger.getLogsByCategory('non-existent');

      expect(logs).toHaveLength(0);
    });

    it('should filter multiple different categories', () => {
      const handshakeLogs = logger.getLogsByCategory('handshake');
      const connectionLogs = logger.getLogsByCategory('connection');
      const dataLogs = logger.getLogsByCategory('data');

      expect(handshakeLogs).toHaveLength(2);
      expect(connectionLogs).toHaveLength(1);
      expect(dataLogs).toHaveLength(1);
    });

    it('should get all handshake logs', () => {
      const handshakeLogs = logger.getHandshakeLogs();

      expect(handshakeLogs).toHaveLength(2);
      expect(handshakeLogs.every((log) => log.category === 'handshake')).toBe(true);
    });
  });

  describe('Filtering by Level', () => {
    beforeEach(() => {
      logger.debug('Debug message', 'general');
      logger.info('Info message', 'general');
      logger.warn('Warning message', 'general');
      logger.error('Error message', 'general');
      logger.error('Another error', 'general');
    });

    it('should filter logs by level', () => {
      const infoLogs = logger.getLogsByLevel('info');

      expect(infoLogs).toHaveLength(1);
      expect(infoLogs[0].level).toBe('info');
    });

    it('should filter multiple logs of same level', () => {
      const errorLogs = logger.getLogsByLevel('error');

      expect(errorLogs).toHaveLength(2);
      errorLogs.forEach((log) => {
        expect(log.level).toBe('error');
      });
    });

    it('should filter debug logs', () => {
      const debugLogs = logger.getLogsByLevel('debug');

      expect(debugLogs).toHaveLength(1);
      expect(debugLogs[0].level).toBe('debug');
    });

    it('should filter warning logs', () => {
      const warnLogs = logger.getLogsByLevel('warn');

      expect(warnLogs).toHaveLength(1);
      expect(warnLogs[0].level).toBe('warn');
    });
  });

  describe('Filtering by Time Range', () => {
    it('should filter logs by time range', () => {
      logger.info('Message 1', 'general');
      const startTime = Date.now();

      setTimeout(() => {
        logger.info('Message 2', 'general');
      }, 10);

      setTimeout(() => {
        logger.info('Message 3', 'general');
        const endTime = Date.now();

        const logsInRange = logger.getLogsByTimeRange(startTime, endTime);
        expect(logsInRange.length).toBeGreaterThan(0);
      }, 20);
    });

    it('should respect start time filter', () => {
      logger.info('Old message', 'general');
      const cutoffTime = Date.now();

      logger.info('New message', 'general');

      const logsAfterCutoff = logger.getLogsByTimeRange(cutoffTime, Date.now() + 1000);
      expect(logsAfterCutoff.length).toBeGreaterThan(0);
      logsAfterCutoff.forEach((log) => {
        expect(log.timestamp).toBeGreaterThanOrEqual(cutoffTime);
      });
    });

    it('should respect end time filter', () => {
      logger.info('First message', 'general');
      const cutoffTime = Date.now();

      logger.info('Second message', 'general');

      const logsBeforeCutoff = logger.getLogsByTimeRange(0, cutoffTime);
      expect(logsBeforeCutoff.length).toBeGreaterThan(0);
    });
  });

  describe('Filtering with Multiple Criteria', () => {
    beforeEach(() => {
      logger.info('Handshake sent', 'handshake');
      logger.info('Connection made', 'connection');
      logger.warn('Handshake retry', 'handshake');
      logger.error('Handshake failed', 'handshake');
    });

    it('should filter by category and level', () => {
      const handshakeErrors = logger.getLogs({
        category: 'handshake',
        level: 'error',
      });

      expect(handshakeErrors).toHaveLength(1);
      expect(handshakeErrors[0].message).toContain('failed');
    });

    it('should filter by category and level and time', () => {
      const startTime = Date.now() - 1000;
      const endTime = Date.now() + 1000;

      const filtered = logger.getLogs({
        category: 'handshake',
        level: 'warn',
        startTime,
        endTime,
      });

      expect(filtered.length).toBeGreaterThan(0);
      expect(filtered.every((log) => log.level === 'warn')).toBe(true);
    });
  });

  describe('JSON Export', () => {
    beforeEach(() => {
      logger.info('Handshake sent', 'handshake', { sessionId: 'session-001' });
      logger.info('Handshake response', 'handshake', { status: 'ok' });
    });

    it('should export logs as valid JSON', () => {
      const json = logger.exportAsJSON();

      expect(() => JSON.parse(json)).not.toThrow();
    });

    it('should export all logs by default', () => {
      const json = logger.exportAsJSON();
      const logs = JSON.parse(json);

      expect(logs).toHaveLength(2);
    });

    it('should export with filter applied', () => {
      const json = logger.exportAsJSON({ category: 'handshake' });
      const logs = JSON.parse(json);

      expect(logs).toHaveLength(2);
      logs.forEach((log: LogEntry) => {
        expect(log.category).toBe('handshake');
      });
    });

    it('should include all log properties in export', () => {
      const json = logger.exportAsJSON();
      const logs = JSON.parse(json);

      expect(logs[0]).toHaveProperty('id');
      expect(logs[0]).toHaveProperty('timestamp');
      expect(logs[0]).toHaveProperty('level');
      expect(logs[0]).toHaveProperty('category');
      expect(logs[0]).toHaveProperty('message');
      expect(logs[0]).toHaveProperty('data');
    });

    it('should maintain data integrity in JSON export', () => {
      const json = logger.exportAsJSON();
      const logs = JSON.parse(json);

      expect(logs[0].data.sessionId).toBe('session-001');
      expect(logs[1].data.status).toBe('ok');
    });
  });

  describe('CSV Export', () => {
    beforeEach(() => {
      logger.info('Handshake sent', 'handshake', { sessionId: 'session-001' });
      logger.warn('Handshake retry', 'handshake');
    });

    it('should export logs as valid CSV', () => {
      const csv = logger.exportAsCSV();

      expect(csv).toContain('id,timestamp,level,category,message');
      const lines = csv.split('\n');
      expect(lines.length).toBeGreaterThan(1);
    });

    it('should include header row in CSV', () => {
      const csv = logger.exportAsCSV();

      expect(csv.startsWith('id,timestamp,level,category,message')).toBe(true);
    });

    it('should include all log entries in CSV', () => {
      const csv = logger.exportAsCSV();
      const lines = csv.split('\n').filter((line) => line.length > 0);

      expect(lines.length).toBe(3); // header + 2 logs
    });

    it('should escape quotes in CSV', () => {
      logger.clear();
      logger.info('Message with "quotes"', 'handshake');

      const csv = logger.exportAsCSV();

      expect(csv).toContain('""quotes""');
    });

    it('should export with filter applied', () => {
      const csv = logger.exportAsCSV({ level: 'warn' });
      const lines = csv.split('\n').filter((line) => line.length > 0);

      expect(lines.length).toBe(2); // header + 1 warning
    });

    it('should handle empty export', () => {
      const csv = logger.exportAsCSV({ category: 'non-existent' });

      expect(csv).toBe('id,timestamp,level,category,message\n');
    });
  });

  describe('Log Management', () => {
    it('should get all logs', () => {
      logger.info('Message 1', 'general');
      logger.info('Message 2', 'general');

      const allLogs = logger.getAllLogs();
      expect(allLogs).toHaveLength(2);
    });

    it('should return copy of logs', () => {
      logger.info('Message', 'general');

      const logs1 = logger.getAllLogs();
      const logs2 = logger.getAllLogs();

      expect(logs1).toEqual(logs2);
      expect(logs1).not.toBe(logs2);
    });

    it('should get log count', () => {
      logger.info('Message 1', 'general');
      logger.info('Message 2', 'general');
      logger.info('Message 3', 'general');

      expect(logger.getLogCount()).toBe(3);
    });

    it('should clear logs', () => {
      logger.info('Message', 'general');
      expect(logger.getLogCount()).toBe(1);

      logger.clear();
      expect(logger.getLogCount()).toBe(0);
    });

    it('should assign unique IDs to logs', () => {
      logger.info('Message 1', 'general');
      logger.info('Message 2', 'general');

      const logs = logger.getAllLogs();
      const ids = logs.map((log) => log.id);

      expect(ids[0]).not.toBe(ids[1]);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  describe('Statistics', () => {
    beforeEach(() => {
      logger.debug('Debug', 'general');
      logger.info('Info 1', 'handshake');
      logger.info('Info 2', 'connection');
      logger.warn('Warning', 'handshake');
      logger.error('Error 1', 'handshake');
      logger.error('Error 2', 'data');
    });

    it('should provide log statistics', () => {
      const stats = logger.getStatistics();

      expect(stats).toHaveProperty('totalLogs', 6);
      expect(stats).toHaveProperty('byLevel');
      expect(stats).toHaveProperty('byCategory');
    });

    it('should count logs by level', () => {
      const stats = logger.getStatistics();

      expect(stats.byLevel.debug).toBe(1);
      expect(stats.byLevel.info).toBe(2);
      expect(stats.byLevel.warn).toBe(1);
      expect(stats.byLevel.error).toBe(2);
    });

    it('should count logs by category', () => {
      const stats = logger.getStatistics();

      expect(stats.byCategory.handshake).toBe(3);
      expect(stats.byCategory.connection).toBe(1);
      expect(stats.byCategory.data).toBe(1);
      expect(stats.byCategory.general).toBe(1);
    });
  });

  describe('Event Listeners', () => {
    it('should notify listeners on new log', () => {
      const listener = jest.fn();
      logger.onLogAdded(listener);

      logger.info('Test message', 'general');

      expect(listener).toHaveBeenCalled();
    });

    it('should pass log entry to listener', () => {
      const listener = jest.fn();
      logger.onLogAdded(listener);

      logger.info('Test message', 'test-category');

      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Test message',
          category: 'test-category',
        })
      );
    });

    it('should notify multiple listeners', () => {
      const listener1 = jest.fn();
      const listener2 = jest.fn();

      logger.onLogAdded(listener1);
      logger.onLogAdded(listener2);

      logger.info('Test message', 'general');

      expect(listener1).toHaveBeenCalled();
      expect(listener2).toHaveBeenCalled();
    });
  });

  describe('Max Logs Limit', () => {
    it('should respect max logs limit', () => {
      const limitedLogger = new UILogger(5);

      for (let i = 0; i < 10; i++) {
        limitedLogger.info(`Message ${i}`, 'general');
      }

      expect(limitedLogger.getLogCount()).toBe(5);
    });

    it('should keep most recent logs when limit exceeded', () => {
      const limitedLogger = new UILogger(3);

      limitedLogger.info('First', 'general');
      limitedLogger.info('Second', 'general');
      limitedLogger.info('Third', 'general');
      limitedLogger.info('Fourth', 'general');

      const logs = limitedLogger.getAllLogs();
      expect(logs.map((log) => log.message)).toEqual(
        expect.arrayContaining(['Second', 'Third', 'Fourth'])
      );
    });
  });

  describe('HTML Export', () => {
    beforeEach(() => {
      logger.info('Info message', 'general');
      logger.error('Error message', 'general');
    });

    it('should export logs as HTML', () => {
      const html = logger.exportAsHTML();

      expect(html).toContain('<html>');
      expect(html).toMatch(/<table[^>]*>/);  // Match <table> or <table border="1">
      expect(html).toContain('</table>');
      expect(html).toContain('</html>');
    });

    it('should include log entries in HTML table', () => {
      const html = logger.exportAsHTML();

      expect(html).toContain('Info message');
      expect(html).toContain('Error message');
    });

    it('should apply log level classes', () => {
      const html = logger.exportAsHTML();

      expect(html).toContain('class="log-info"');
      expect(html).toContain('class="log-error"');
    });
  });
});
