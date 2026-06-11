import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgoLocationsPage } from './ngo-locations.page';

describe('NgoLocationsPage', () => {
  let component: NgoLocationsPage;
  let fixture: ComponentFixture<NgoLocationsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(NgoLocationsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
