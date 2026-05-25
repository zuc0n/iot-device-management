/**
 * WebSocket Manager
 * Handles WebSocket connections and automatic handshake
 */

import { Handshake, IHandshakeConfig } from './commands/Handshake';

export interface IWebSocketConfig {
  url: string;
  handshakeConfig: IHandshakeConfig;
  reconnectAttempts?: number;
  reconnectDelay?: number;
}

export interface IMessageLog {
  timestamp: number;
  type: 'sent' | 'received';
  messageType: string;
  data: any;
}

export class WebSocketManager {
  private ws: WebSocket | null = null;
  private config: IWebSocketConfig;
  private messageLog: IMessageLog[] = [];
  private reconnectAttempts: number = 0;
  private handshakeComplete: boolean = false;

  // Callbacks
  private onConnectedCallback?: () => void;
  private onDisconnectedCallback?: () => void;
  private onMessageReceivedCallback?: (data: any) => void;
  private onLogCallback?: (log: IMessageLog) => void;

  constructor(config: IWebSocketConfig) {
    this.config = {
      reconnectAttempts: config.reconnectAttempts || 3,
      reconnectDelay: config.reconnectDelay || 1000,
      ...config,
    };
  }

  /**
   * Connect to WebSocket server
   */
  public connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.config.url);

        this.ws.onopen = () => {
          this.reconnectAttempts = 0;
          console.log('[WebSocket] Connected');
          this.sendHandshake();
          this.onConnectedCallback?.();
          resolve();
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(event.data);
        };

        this.ws.onerror = (error) => {
          console.error('[WebSocket] Error:', error);
          reject(error);
        };

        this.ws.onclose = () => {
          console.log('[WebSocket] Disconnected');
          this.handshakeComplete = false;
          this.onDisconnectedCallback?.();
          this.attemptReconnect();
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Send handshake message after successful connection
   */
  private sendHandshake(): void {
    try {
      const handshake = new Handshake(this.config.handshakeConfig);
      const message = handshake.build();

      this.send(message);
      this.logMessage('sent', 'Handshake', message);
      console.log('[Handshake] Handshake message sent');
    } catch (error) {
      console.error('[Handshake] Error sending handshake:', error);
      this.logMessage('sent', 'Handshake', { error: String(error) });
    }
  }

  /**
   * Handle incoming messages
   */
  private handleMessage(data: string): void {
    try {
      const message = JSON.parse(data);
      this.logMessage('received', message.type || 'Unknown', message);

      if (message.type === 'Handshake' && message.ack === true) {
        this.handshakeComplete = true;
        console.log('[Handshake] Handshake acknowledged by server');
      }

      this.onMessageReceivedCallback?.(message);
    } catch (error) {
      console.error('[WebSocket] Error parsing message:', error);
      this.logMessage('received', 'Error', { error: String(error) });
    }
  }

  /**
   * Send a message through the WebSocket
   */
  public send(message: any): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket is not connected');
    }
    this.ws.send(JSON.stringify(message));
  }

  /**
   * Disconnect from WebSocket
   */
  public disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  /**
   * Attempt to reconnect
   */
  private attemptReconnect(): void {
    if (this.reconnectAttempts < this.config.reconnectAttempts!) {
      this.reconnectAttempts++;
      const delay = this.config.reconnectDelay! * this.reconnectAttempts;
      console.log(`[WebSocket] Attempting to reconnect in ${delay}ms (Attempt ${this.reconnectAttempts})`);
      setTimeout(() => this.connect().catch(console.error), delay);
    }
  }

  /**
   * Log message for UI display
   */
  private logMessage(type: 'sent' | 'received', messageType: string, data: any): void {
    const log: IMessageLog = {
      timestamp: Date.now(),
      type,
      messageType,
      data,
    };
    this.messageLog.push(log);
    this.onLogCallback?.(log);
  }

  /**
   * Get all logged messages
   */
  public getMessageLog(): IMessageLog[] {
    return [...this.messageLog];
  }

  /**
   * Clear message log
   */
  public clearMessageLog(): void {
    this.messageLog = [];
  }

  /**
   * Set callback for connection event
   */
  public onConnected(callback: () => void): void {
    this.onConnectedCallback = callback;
  }

  /**
   * Set callback for disconnection event
   */
  public onDisconnected(callback: () => void): void {
    this.onDisconnectedCallback = callback;
  }

  /**
   * Set callback for received messages
   */
  public onMessageReceived(callback: (data: any) => void): void {
    this.onMessageReceivedCallback = callback;
  }

  /**
   * Set callback for log events
   */
  public onLog(callback: (log: IMessageLog) => void): void {
    this.onLogCallback = callback;
  }

  /**
   * Check if handshake is complete
   */
  public isHandshakeComplete(): boolean {
    return this.handshakeComplete;
  }

  /**
   * Check if connected
   */
  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  /**
   * Update handshake configuration dynamically
   */
  public updateHandshakeConfig(newConfig: Partial<IHandshakeConfig>): void {
    this.config.handshakeConfig = {
      ...this.config.handshakeConfig,
      ...newConfig,
    };
  }
}
