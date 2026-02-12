import { Injectable, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { lastValueFrom } from 'rxjs';
import * as fs from 'fs';

@Injectable()
export class LightwareService {
  private readonly logger = new Logger(LightwareService.name);

  constructor(private readonly httpService: HttpService) {}

  async getDeviceInfo(ip: string) {
    try {
      const urlBase = `http://${ip}/api`;
      // Timeout gesetzt, damit wir nicht ewig warten bei falschen IPs
      const config = { timeout: 3000 };

      const [labelRes, versionRes, productRes] = await Promise.all([
        lastValueFrom(
          this.httpService.get(
            `${urlBase}/V1/MANAGEMENT/LABEL/DeviceLabel`,
            config,
          ),
        ),
        lastValueFrom(
          this.httpService.get(
            `${urlBase}/V1/MANAGEMENT/UID/PACKAGE/Version`,
            config,
          ),
        ),
        lastValueFrom(
          this.httpService.get(
            `${urlBase}/V1/MANAGEMENT/UID/ProductCode`,
            config,
          ),
        ).catch(() => ({ data: 'Unknown' })),
      ]);

      return {
        deviceLabel: labelRes.data,
        firmwareVersion: versionRes.data,
        deviceType: productRes.data,
      };
    } catch (error) {
      this.logger.error(`Verbindung zu ${ip} fehlgeschlagen: ${error.message}`);
      throw new HttpException(
        `Gerät unter ${ip} nicht erreichbar oder kein UCX API Access`,
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  async updateFirmware(ip: string, filePath: string) {
    const urlBase = `http://${ip}/api/V1/MANAGEMENT/UPDATE`;

    // 1. Status prüfen
    const statusRes = await lastValueFrom(
      this.httpService.get(`${urlBase}/Status`),
    );
    if (statusRes.data !== 'Idle') {
      throw new Error(
        `Gerät ${ip} ist nicht bereit (Status: ${statusRes.data})`,
      );
    }

    // 2. Upload
    const { size } = fs.statSync(filePath);
    const fileStream = fs.createReadStream(filePath);

    this.logger.log(`Starte Upload zu ${ip}...`);
    await lastValueFrom(
      this.httpService.post(`${urlBase}/Package`, fileStream, {
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Length': size,
        },
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
      }),
    );

    // 3. Config behalten (Factory Reset verhindern)
    try {
      await lastValueFrom(
        this.httpService.delete(`${urlBase}/CONFIG/dofactoryreset`),
      );
    } catch (e) {}

    // 4. Start Update
    this.logger.log(`Starte Installation auf ${ip}...`);
    await lastValueFrom(
      this.httpService.post(`${urlBase}/update`, 'force', {
        headers: { 'Content-Type': 'text/plain' },
      }),
    );

    return true;
  }

  async getUpdateStatus(ip: string) {
    try {
      const res = await lastValueFrom(
        this.httpService.get(`http://${ip}/api/V1/MANAGEMENT/UPDATE/Status`),
      );
      return res.data;
    } catch (e) {
      return 'Unknown';
    }
  }
}
