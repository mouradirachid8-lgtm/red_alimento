import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MyLotsPage } from './my-lots.page';

describe('MyLotsPage', () => {
  let component: MyLotsPage;
  let fixture: ComponentFixture<MyLotsPage>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(MyLotsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});