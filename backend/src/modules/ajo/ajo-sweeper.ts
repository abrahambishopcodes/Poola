import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { AjoService } from './ajo.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';

@Injectable()
export class AjoSweeper implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | undefined;
  private running = false;
  private readonly logger = new Logger(AjoSweeper.name);

  constructor(private readonly ajo: AjoService, private readonly notifications: NotificationsService) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.tick(), 60_000);
    void this.tick();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick() {
    if (this.running) return;
    this.running = true;
    try { await this.ajo.sweep(); await this.notifications.scheduleAjoReminders(); await this.notifications.dispatch(); }
    catch (error) { this.logger.error('Ajo sweep failed', error instanceof Error ? error.stack : String(error)); }
    finally { this.running = false; }
  }
}
