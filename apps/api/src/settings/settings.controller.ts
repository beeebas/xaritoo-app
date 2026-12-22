import { BadRequestException, Body, Controller, Get, Param, Put } from '@nestjs/common';
import { Public, Roles } from '../common/auth';
import { GROUPS, SettingsGroup, SettingsService } from './settings.service';

@Controller()
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  /** Business name, logo and which payment methods to show at checkout. */
  @Public()
  @Get('settings/public')
  publicSettings() {
    return this.settings.publicView();
  }

  @Roles('admin')
  @Get('admin/settings')
  all() {
    return this.settings.masked();
  }

  @Roles('admin')
  @Put('admin/settings/:group')
  save(@Param('group') group: string, @Body() body: Record<string, unknown>) {
    if (!GROUPS.includes(group as SettingsGroup)) throw new BadRequestException('Unknown settings group');
    if (group === 'home') throw new BadRequestException('Edit the home page at PUT /admin/home');
    return this.settings.save(group as SettingsGroup, body as never);
  }
}
