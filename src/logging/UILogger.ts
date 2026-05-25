/**
 * UI Logger
 * Manages logging of handshake messages and responses in the UI log panel
 */

export interface ILogEntry {
  id: string;
  timestamp: number;
  level: 'debug' | 'info' | 'warn' | 'error';
  category: string;
  message: string;
  data?: any;
  formattedTime: string;
}

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export class UILogger {
  private logs: ILogEntry[] = [];
  private maxLogs: number = 1000;
  private logListeners: ((log: ILogEntry) => void)[] = [];
  private logLevel: LogLevel = 'info';

  constructor(maxLogs?: number, logLevel?: LogLevel) {
    if (maxLogs) this.maxLogs = maxLogs;
    if (logLevel) this.logLevel = logLevel;
  }

  /**
   * Log a message
   */
  public log(
    level: LogLevel,
    category: string,
    message: string,
    data?: any
  ): ILogEntry {
    // Check if message should be logged based on log level
    if (!this.shouldLog(level)) {
      return this.createLogEntry(level, category, message, data);
    }

    const entry = this.createLogEntry(level, category, message, data);
    this.logs.push(entry);

    // Maintain max logs
    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }

    // Notify listeners
    this.logListeners.forEach((listener) => listener(entry));

    return entry;
  }

  /**
   * Log Handshake sent message
   */
  public logHandshakeSent(data: any): ILogEntry {
    return this.log('info', 'Handshake', 'Handshake message sent to server', data);
  }

  /**
   * Log Handshake received/ack message
   */
  public logHandshakeResponse(data: any): ILogEntry {
    return this.log('info', 'Handshake', 'Handshake acknowledgment received', data);
  }

  /**
   * Log error
   */
  public error(category: string, message: string, error?: Error | any): ILogEntry {
    const errorData = error instanceof Error ? error.message : String(error);
    return this.log('error', category, message, errorData);
  }

  /**
   * Log warning
   */
  public warn(category: string, message: string, data?: any): ILogEntry {
    return this.log('warn', category, message, data);
  }

  /**
   * Log info
   */
  public info(category: string, message: string, data?: any): ILogEntry {
    return this.log('info', category, message, data);
  }

  /**
   * Log debug
   */
  public debug(category: string, message: string, data?: any): ILogEntry {
    return this.log('debug', category, message, data);
  }

  /**
   * Check if message should be logged based on log level
   */
  private shouldLog(level: LogLevel): boolean {
    const levels = ['debug', 'info', 'warn', 'error'];
    const currentIndex = levels.indexOf(this.logLevel);
    const messageIndex = levels.indexOf(level);
    return messageIndex >= currentIndex;
  }

  /**
   * Create a log entry
   */
  private createLogEntry(
    level: LogLevel,
    category: string,
    message: string,
    data?: any
  ): ILogEntry {
    return {
      id: this.generateId(),
      timestamp: Date.now(),
      level,
      category,
      message,
      data,
      formattedTime: this.formatTime(Date.now()),
    };
  }

  /**
   * Subscribe to log events
   */
  public onLog(listener: (log: ILogEntry) => void): () => void {
    this.logListeners.push(listener);
    // Return unsubscribe function
    return () => {
      this.logListeners = this.logListeners.filter((l) => l !== listener);
    };
  }

  /**
   * Get all logs
   */
  public getLogs(): ILogEntry[] {
    return [...this.logs];
  }

  /**
   * Get logs filtered by category
   */
  public getLogsByCategory(category: string): ILogEntry[] {
    return this.logs.filter((log) => log.category === category);
  }

  /**
   * Get logs filtered by level
   */
  public getLogsByLevel(level: LogLevel): ILogEntry[] {
    return this.logs.filter((log) => log.level === level);
  }

  /**
   * Clear all logs
   */
  public clear(): void {
    this.logs = [];
  }

  /**
   * Set log level
   */
  public setLogLevel(level: LogLevel): void {
    this.logLevel = level;
  }

  /**
   * Get current log level
   */
  public getLogLevel(): LogLevel {
    return this.logLevel;
  }

  /**
   * Export logs as JSON
   */
  public exportJSON(): string {
    return JSON.stringify(this.logs, null, 2);
  }

  /**
   * Export logs as CSV
   */
  public exportCSV(): string {
    const headers = ['Time', 'Level', 'Category', 'Message', 'Data'];
    const rows = this.logs.map((log) => [
      log.formattedTime,
      log.level.toUpperCase(),
      log.category,
      log.message,
      log.data ? JSON.stringify(log.data) : '',
    ]);

    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((cell) => {
          const content = String(cell).replace(/"/g, '""');
          return content.includes(',') ? `"${content}"` : content;
        }).join(',')
      )
      .join('\n');

    return csvContent;
  }

  /**
   * Export logs as HTML table
   */
  public exportAsHTML(): string {
    const rows = this.logs.map((log) => `
      <tr class="log-${log.level}">
        <td>${log.id}</td>
        <td>${log.formattedTime}</td>
        <td>${log.level.toUpperCase()}</td>
        <td>${log.category}</td>
        <td>${log.message}</td>
        <td>${log.data ? JSON.stringify(log.data) : ''}</td>
      </tr>
    `).join('');

    return `<html>
  <body>
    <table border="1">
      <thead>
        <tr>
          <th>ID</th>
          <th>Time</th>
          <th>Level</th>
          <th>Category</th>
          <th>Message</th>
          <th>Data</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  </body>
</html>`;
  }

  /**
   * Format timestamp
   */
  private formatTime(timestamp: number): string {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      fractionalSecondDigits: 3,
    });
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `log-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}
