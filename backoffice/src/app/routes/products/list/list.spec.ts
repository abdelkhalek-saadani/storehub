import {waitForAsync, ComponentFixture, TestBed} from '@angular/core/testing';
import {PageHeader} from '@shared';

import {ProductsList} from './list';
import {HttpClientTestingModule, provideHttpClientTesting} from '@angular/common/http/testing';
import {provideHttpClient, withInterceptors} from '@angular/common/http';
import {errorInterceptor} from '@core';
import {ConfigService} from '@core/ConfigService';

describe('ProductsList', () => {
  let component: ProductsList;
  let fixture: ComponentFixture<ProductsList>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [PageHeader],
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        {
          provide: ConfigService, useValue:
            {get: () => ({catalogApiUrl: 'someurl'})}
        }
      ],
    })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ProductsList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
