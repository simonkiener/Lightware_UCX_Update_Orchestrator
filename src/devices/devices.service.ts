import { Injectable, OnModuleInit } from '@nestjs/common';
import * as fs from 'fs-extra';
import * as path from 'path';

export interface Device {
  ip: string;
  roomName: string;
  deviceLabel?: string;
  deviceType?: string;
  firmwareVersion?: string;
  lastCheck?: Date;
}

@Injectable()
export class DevicesService implements OnModuleInit {
  private readonly dbPath = path.join(process.cwd(), 'deviceList.json');
  private devices: Device[] = [];

  async onModuleInit() {
    if (await fs.pathExists(this.dbPath)) {
      this.devices = await fs.readJSON(this.dbPath);
    } else {
      await fs.writeJSON(this.dbPath, []);
    }
  }

  async getAll(): Promise<Device[]> {
    return this.devices;
  }

  async addDevice(device: Device): Promise<void> {
    const index = this.devices.findIndex((d) => d.ip === device.ip);
    if (index > -1) {
      this.devices[index] = { ...this.devices[index], ...device };
    } else {
      this.devices.push(device);
    }
    await this.save();
  }

  private async save() {
    await fs.writeJSON(this.dbPath, this.devices, { spaces: 2 });
  }
}
