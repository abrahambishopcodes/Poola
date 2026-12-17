import { AjoRetentionService } from './ajo-retention.service.js';
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { AjoService } from './ajo.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';

@Injectable()
export class AjoSweeper implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | undefined;
  private sweep?: Promise<void>;
  private delivery?: Promise<void>;
  private readonly logger = new Logger(AjoSweeper.name);

  constructor(private readonly retention: AjoRetentionService, private readonly ajo: AjoService, private readonly notifications: NotificationsService) {}

  onModuleInit() {
    const run = () => {
      this.sweep ??= this.tick().finally(() => { this.sweep = undefined; });
      this.delivery ??= this.deliver().finally(() => { this.delivery = undefined; });
    };
    this.timer = setInterval(run, 60_000);
    run();
  }

  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    await Promise.all([this.sweep, this.delivery]);
  }

  private async deliver() {
    try {
      await this.notifications.dispatch();
      await this.notifications.checkReceipts();
    } catch (error) {
      this.logger.error('Push delivery failed', error instanceof Error ? error.stack : String(error));
    }
  }

  private async tick() {
    try { await this.ajo.sweep(); await this.notifications.scheduleAjoReminders(); await this.retention.run(); }
    catch (error) { this.logger.error('Ajo sweep failed', error instanceof Error ? error.stack : String(error)); }
  }
}
