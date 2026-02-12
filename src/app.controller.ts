import {
  Body,
  Controller,
  Get,
  Post,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { DevicesService } from './devices/devices.service';
import { LightwareService } from './lightware/lightware.service';
import { OrchestratorService } from './update/orchestrator.service';

@Controller('api')
export class AppController {
  constructor(
    private devService: DevicesService,
    private lwService: LightwareService,
    private orchService: OrchestratorService,
  ) {}

  @Get('devices')
  async getDevices() {
    return this.devService.getAll();
  }

  @Post('devices')
  async addDevice(@Body() body: { ip: string; roomName: string }) {
    // Check Hardware
    const info = await this.lwService.getDeviceInfo(body.ip);

    // Save
    await this.devService.addDevice({
      ip: body.ip,
      roomName: body.roomName,
      ...info,
      lastCheck: new Date(),
    });
    return { success: true, info };
  }

  @Post('update/start')
  async startUpdate(@Body() body: { ips: string[]; startTime: string }) {
    try {
      return await this.orchService.scheduleUpdates(
        body.ips,
        new Date(body.startTime),
      );
    } catch (e) {
      throw new HttpException(e.message, HttpStatus.BAD_REQUEST);
    }
  }
}
