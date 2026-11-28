import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import {AppConfig, ConfigService} from '@core/ConfigService';


fetch('/config.json')
  .then((res) => res.json())
  .then((config: AppConfig) => {
    const configService = new ConfigService();
    configService.setConfig(config);
    console.info('Config service initialized');
    console.log(configService.get());
    bootstrapApplication(App, {
      providers: [
        ...appConfig.providers,
        {
          provide: ConfigService,
          useValue: configService,
        }
      ],
    }).catch((err) => console.error(err));
  });

