import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { AppController } from './app.controller';
import { DevicesService } from './devices/devices.service';
import { LightwareService } from './lightware/lightware.service';
import { OrchestratorService } from './update/orchestrator.service';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';

@Module({
  imports: [
    HttpModule,
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'public'),
    }),
  ],
  controllers: [AppController],
  providers: [DevicesService, LightwareService, OrchestratorService],
})
export class AppModule {}
