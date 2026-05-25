/**
 * Command Registry
 * Manages all commands (Handshake, Subscribe, Ping, etc.)
 */

import { Handshake, IHandshakeConfig, IHandshakeMessage } from './commands/Handshake';

export type MessageType = 'Handshake' | 'Subscribe' | 'Ping' | 'Unsubscribe' | 'Command';

export interface ICommand {
  type: MessageType;
  toJSON(): string;
}

export interface ICommandConfig {
  handshake?: IHandshakeConfig;
  defaultCommands?: MessageType[];
}

/**
 * Generic Subscribe command for backwards compatibility
 */
export class Subscribe implements ICommand {
  type: MessageType = 'Subscribe';

  constructor(
    private topic: string,
    private options?: Record<string, any>
  ) {}

  toJSON(): string {
    return JSON.stringify({
      type: this.type,
      topic: this.topic,
      options: this.options || {},
    });
  }
}

/**
 * Generic Ping command for backwards compatibility
 */
export class Ping implements ICommand {
  type: MessageType = 'Ping';
  timestamp: number;

  constructor() {
    this.timestamp = Date.now();
  }

  toJSON(): string {
    return JSON.stringify({
      type: this.type,
      timestamp: this.timestamp,
    });
  }
}

/**
 * Command Registry for managing all available commands
 */
export class CommandRegistry {
  private commands: Map<string, ICommand> = new Map();
  private defaultCommands: MessageType[] = ['Handshake'];

  constructor(config?: ICommandConfig) {
    if (config?.defaultCommands) {
      this.defaultCommands = config.defaultCommands;
    }
  }

  /**
   * Register a command
   */
  public register(name: string, command: ICommand): void {
    this.commands.set(name, command);
  }

  /**
   * Get a registered command
   */
  public get(name: string): ICommand | undefined {
    return this.commands.get(name);
  }

  /**
   * Create a Handshake command
   */
  public createHandshake(config: IHandshakeConfig): Handshake {
    return new Handshake(config);
  }

  /**
   * Create a Subscribe command
   */
  public createSubscribe(topic: string, options?: Record<string, any>): Subscribe {
    return new Subscribe(topic, options);
  }

  /**
   * Create a Ping command
   */
  public createPing(): Ping {
    return new Ping();
  }

  /**
   * Get all registered commands
   */
  public getAll(): Record<string, ICommand> {
    const result: Record<string, ICommand> = {};
    this.commands.forEach((command, name) => {
      result[name] = command;
    });
    return result;
  }

  /**
   * Get default commands
   */
  public getDefaultCommands(): MessageType[] {
    return [...this.defaultCommands];
  }

  /**
   * Set default commands
   */
  public setDefaultCommands(commands: MessageType[]): void {
    this.defaultCommands = commands;
  }

  /**
   * Build default message sequence
   */
  public buildDefaultSequence(handshakeConfig: IHandshakeConfig): ICommand[] {
    const sequence: ICommand[] = [];

    for (const cmdType of this.defaultCommands) {
      switch (cmdType) {
        case 'Handshake':
          sequence.push(this.createHandshake(handshakeConfig));
          break;
        case 'Subscribe':
          sequence.push(this.createSubscribe('events'));
          break;
        case 'Ping':
          sequence.push(this.createPing());
          break;
      }
    }

    return sequence;
  }
}
