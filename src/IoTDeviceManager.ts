/**
 * IoT Device Management Application
 * Main orchestrator for WebSocket, Handshake, Commands, and Logging
 */

import { WebSocketManager, IWebSocketConfig } from './WebSocketManager';
import { CommandRegistry, ICommandConfig } from './commands/CommandRegistry';
import { ConfigManager, IAppConfig } from './config/ConfigManager';
import { UILogger } from './logging/UILogger';

export interface IApplicationConfig extends IAppConfig {
  // Extended config for application level settings
}

export class IoTDeviceManager {
  private wsManager: WebSocketManager | null = null;
  private commandRegistry: CommandRegistry;
  private configManager: ConfigManager;
  private uiLogger: UILogger;

  constructor(config: IApplicationConfig) {
    // Initialize configuration
    this.configManager = new ConfigManager(config);

    // Initialize command registry
    this.commandRegistry = new CommandRegistry({
      defaultCommands: ['Handshake'],
    });

    // Initialize UI logger
    this.uiLogger = new UILogger(1000, config.features?.logLevel || 'info');

    // Log initialization
    this.uiLogger.info('App', 'IoT Device Manager initialized');
  }

  /**
   * Initialize and connect to WebSocket
   */
  public async connect(): Promise<void> {
    try {
      const config = this.configManager.getConfig();

      // Create WebSocket manager
      const wsConfig: IWebSocketConfig = {
        url: config.websocket.url,
        handshakeConfig: config.handshake,
        reconnectAttempts: config.websocket.reconnectAttempts,
        reconnectDelay: config.websocket.reconnectDelay,
      };

      this.wsManager = new WebSocketManager(wsConfig);

      // Set up logging
      this.wsManager.onLog((log) => {
        this.uiLogger.log(
          log.type === 'sent' ? 'debug' : 'info',
          log.messageType,
          `[${log.type.toUpperCase()}] ${log.messageType}`,
          log.data
        );
      });

      // Set up callbacks
      this.wsManager.onConnected(() => {
        this.uiLogger.info('Connection', 'WebSocket connected successfully');
      });

      this.wsManager.onDisconnected(() => {
        this.uiLogger.warn('Connection', 'WebSocket disconnected');
      });

      this.wsManager.onMessageReceived((message) => {
        this.handleMessage(message);
      });

      // Connect
      await this.wsManager.connect();
      this.uiLogger.info('Connection', 'WebSocket connection established');
    } catch (error) {
      this.uiLogger.error('Connection', 'Failed to connect to WebSocket', error);
      throw error;
    }
  }

  /**
   * Handle incoming messages
   */
  private handleMessage(message: any): void {
    if (message.type === 'Handshake' && message.ack === true) {
      this.uiLogger.logHandshakeResponse(message);
    } else {
      this.uiLogger.info('Message', `Received ${message.type} message`, message);
    }
  }

  /**
   * Disconnect from WebSocket
   */
  public disconnect(): void {
    if (this.wsManager) {
      this.wsManager.disconnect();
      this.uiLogger.info('Connection', 'WebSocket disconnected');
    }
  }

  /**
   * Get UI Logger for displaying logs in UI
   */
  public getLogger(): UILogger {
    return this.uiLogger;
  }

  /**
   * Get Configuration Manager
   */
  public getConfigManager(): ConfigManager {
    return this.configManager;
  }

  /**
   * Get Command Registry
   */
  public getCommandRegistry(): CommandRegistry {
    return this.commandRegistry;
  }

  /**
   * Get WebSocket Manager
   */
  public getWebSocketManager(): WebSocketManager | null {
    return this.wsManager;
  }

  /**
   * Check connection status
   */
  public isConnected(): boolean {
    return this.wsManager?.isConnected() ?? false;
  }

  /**
   * Check if handshake is complete
   */
  public isHandshakeComplete(): boolean {
    return this.wsManager?.isHandshakeComplete() ?? false;
  }

  /**
   * Send a command message
   */
  public sendCommand(command: string, data?: any): void {
    if (!this.wsManager || !this.wsManager.isConnected()) {
      throw new Error('WebSocket is not connected');
    }

    const message = {
      type: command,
      ...data,
      timestamp: Date.now(),
    };

    this.wsManager.send(message);
    this.uiLogger.info('Command', `Sent ${command} command`, message);
  }

  /**
   * Update handshake configuration dynamically
   */
  public updateHandshakeConfig(updates: Partial<import('./commands/Handshake').IHandshakeConfig>): void {
    this.configManager.updateHandshakeConfig(updates);
    if (this.wsManager) {
      this.wsManager.updateHandshakeConfig(updates);
    }
    this.uiLogger.debug('Config', 'Handshake configuration updated', updates);
  }

  /**
   * Get all logs for display in UI
   */
  public getLogs() {
    return this.uiLogger.getLogs();
  }

  /**
   * Clear all logs
   */
  public clearLogs(): void {
    this.uiLogger.clear();
    this.uiLogger.info('App', 'Logs cleared');
  }

  /**
   * Export logs
   */
  public exportLogs(format: 'json' | 'csv' = 'json'): string {
    return format === 'json' ? this.uiLogger.exportJSON() : this.uiLogger.exportCSV();
  }
}
