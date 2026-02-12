import { Injectable, Logger } from '@nestjs/common';
import { LightwareService } from '../lightware/lightware.service';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class OrchestratorService {
  private readonly logger = new Logger(OrchestratorService.name);
  private isRunning = false;

  constructor(private lightwareService: LightwareService) {}

  async scheduleUpdates(targetIps: string[], startTime: Date) {
    // Suche erste .lfp2 Datei im firmware ordner
    const fwDir = path.join(process.cwd(), 'firmware');
    const files = fs.readdirSync(fwDir).filter((f) => f.endsWith('.lfp2'));

    if (files.length === 0) {
      throw new Error("Keine Firmware (.lfp2) im Ordner 'firmware' gefunden!");
    }
    const firmwarePath = path.join(fwDir, files[0]);

    const delay = startTime.getTime() - new Date().getTime();

    if (delay > 0) {
      setTimeout(
        () => this.startSequentialUpdate(targetIps, firmwarePath),
        delay,
      );
      return {
        message: `Update geplant in ${Math.round(delay / 1000)} Sekunden mit Datei: ${files[0]}`,
      };
    } else {
      this.startSequentialUpdate(targetIps, firmwarePath);
      return { message: `Update startet sofort mit Datei: ${files[0]}` };
    }
  }

  private async startSequentialUpdate(ips: string[], firmwarePath: string) {
    if (this.isRunning) return;
    this.isRunning = true;

    for (const ip of ips) {
      try {
        this.logger.log(`>>> Starte Prozess für ${ip}`);
        await this.lightwareService.updateFirmware(ip, firmwarePath);

        // Polling
        let status = 'Package uploading';
        while (
          status !== 'Idle' &&
          status !== 'Failed' &&
          status !== 'Unknown'
        ) {
          await new Promise((r) => setTimeout(r, 5000));
          status = await this.lightwareService.getUpdateStatus(ip);
          this.logger.log(`Status ${ip}: ${status}`);
        }

        if (status === 'Failed' || status === 'Unknown') {
          this.logger.error(`Update für ${ip} fehlgeschlagen.`);
        } else {
          this.logger.log(`Update für ${ip} erfolgreich abgeschlossen.`);
        }
      } catch (e) {
        this.logger.error(`Fehler bei ${ip}: ${e.message}`);
      }
    }
    this.isRunning = false;
    this.logger.log('Alle Updates abgeschlossen.');
  }
}
