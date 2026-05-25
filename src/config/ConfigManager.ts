/**
 * Configuration Manager
 * Manages dynamic configuration for handshake and other features
 */

import { IHandshakeConfig } from './commands/Handshake';

export interface IAppConfig {
  websocket: {
    url: string;
    reconnectAttempts?: number;
    reconnectDelay?: number;
  };
  handshake: IHandshakeConfig;
  features?: {
    enableAutoHandshake?: boolean;
    enableLogging?: boolean;
    logLevel?: 'debug' | 'info' | 'warn' | 'error';
  };
  custom?: Record<string, any>;
}

export class ConfigManager {
  private config: IAppConfig;
  private configChangeListeners: ((config: IAppConfig) => void)[] = [];

  constructor(initialConfig: IAppConfig) {
    this.config = this.deepClone(initialConfig);
    this.validateConfig();
  }

  /**
   * Get complete configuration
   */
  public getConfig(): IAppConfig {
    return this.deepClone(this.config);
  }

  /**
   * Get handshake configuration
   */
  public getHandshakeConfig(): IHandshakeConfig {
    return this.deepClone(this.config.handshake);
  }

  /**
   * Update handshake configuration dynamically
   */
  public updateHandshakeConfig(updates: Partial<IHandshakeConfig>): void {
    this.config.handshake = {
      ...this.config.handshake,
      ...updates,
    };
    this.notifyConfigChange();
  }

  /**
   * Update WebSocket configuration
   */
  public updateWebSocketConfig(updates: Partial<IAppConfig['websocket']>): void {
    this.config.websocket = {
      ...this.config.websocket,
      ...updates,
    };
    this.notifyConfigChange();
  }

  /**
   * Update features configuration
   */
  public updateFeatures(updates: Partial<IAppConfig['features']>): void {
    this.config.features = {
      ...this.config.features,
      ...updates,
    };
    this.notifyConfigChange();
  }

  /**
   * Update custom configuration
   */
  public updateCustom(key: string, value: any): void {
    if (!this.config.custom) {
      this.config.custom = {};
    }
    this.config.custom[key] = value;
    this.notifyConfigChange();
  }

  /**
   * Get specific configuration field
   */
  public getField(path: string): any {
    const keys = path.split('.');
    let value: any = this.config;

    for (const key of keys) {
      if (value && typeof value === 'object' && key in value) {
        value = value[key];
      } else {
        return undefined;
      }
    }

    return value;
  }

  /**
   * Validate configuration
   */
  private validateConfig(): void {
    if (!this.config.websocket?.url) {
      throw new Error('WebSocket URL is required');
    }
    if (!this.config.handshake?.clientId) {
      throw new Error('Handshake clientId is required');
    }
  }

  /**
   * Subscribe to configuration changes
   */
  public onChange(callback: (config: IAppConfig) => void): () => void {
    this.configChangeListeners.push(callback);
    // Return unsubscribe function
    return () => {
      this.configChangeListeners = this.configChangeListeners.filter((cb) => cb !== callback);
    };
  }

  /**
   * Notify all listeners of configuration change
   */
  private notifyConfigChange(): void {
    this.configChangeListeners.forEach((listener) => listener(this.deepClone(this.config)));
  }

  /**
   * Export configuration as JSON
   */
  public toJSON(): string {
    return JSON.stringify(this.config, null, 2);
  }

  /**
   * Load configuration from JSON
   */
  public fromJSON(json: string): void {
    try {
      this.config = JSON.parse(json);
      this.validateConfig();
      this.notifyConfigChange();
    } catch (error) {
      throw new Error(`Invalid configuration JSON: ${error}`);
    }
  }

  /**
   * Deep clone utility
   */
  private deepClone(obj: any): any {
    return JSON.parse(JSON.stringify(obj));
  }

  /**
   * Reset to default configuration
   */
  public reset(defaultConfig: IAppConfig): void {
    this.config = this.deepClone(defaultConfig);
    this.validateConfig();
    this.notifyConfigChange();
  }
}
