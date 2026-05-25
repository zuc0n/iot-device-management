/**
 * Handshake Command
 * Establishes initial communication between client and server after WebSocket connection
 */

export interface IHandshakeConfig {
  clientId: string;
  token?: string;
  capabilities?: string[];
  metadata?: Record<string, any>;
}

export interface IHandshakeMessage {
  type: 'Handshake';
  clientId: string;
  capabilities?: string[];
  token?: string;
  session?: {
    id: string;
    timestamp: number;
  };
  metadata?: Record<string, any>;
}

export class Handshake {
  private config: IHandshakeConfig;
  private message: IHandshakeMessage | null = null;

  constructor(config: IHandshakeConfig) {
    this.config = this.validateConfig(config);
  }

  /**
   * Validate handshake configuration before sending
   */
  private validateConfig(config: IHandshakeConfig): IHandshakeConfig {
    if (!config.clientId || config.clientId.trim() === '') {
      throw new Error('clientId is required and must not be empty');
    }
    return config;
  }

  /**
   * Build the handshake message to be sent to the server
   */
  public build(): IHandshakeMessage {
    this.message = {
      type: 'Handshake',
      clientId: this.config.clientId,
      capabilities: this.config.capabilities || ['messaging', 'logging'],
      token: this.config.token,
      session: {
        id: this.generateSessionId(),
        timestamp: Date.now(),
      },
      metadata: this.config.metadata || {},
    };
    return this.message;
  }

  /**
   * Get the built message
   */
  public getMessage(): IHandshakeMessage {
    if (!this.message) {
      return this.build();
    }
    return this.message;
  }

  /**
   * Convert message to JSON for transmission
   */
  public toJSON(): string {
    return JSON.stringify(this.getMessage());
  }

  /**
   * Generate a unique session ID
   */
  private generateSessionId(): string {
    return `${this.config.clientId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Update configuration dynamically
   */
  public updateConfig(newConfig: Partial<IHandshakeConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.message = null; // Reset message so it rebuilds with new config
  }

  /**
   * Get current configuration
   */
  public getConfig(): IHandshakeConfig {
    return { ...this.config };
  }
}
